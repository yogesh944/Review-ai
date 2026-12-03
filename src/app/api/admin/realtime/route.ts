import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { getAdminDashboardSnapshot } from '@/lib/stores';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  if (!(await verifyAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const encoder = new TextEncoder();
  const supabase = getSupabaseAdmin();

  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let inFlight = false;
      let pending = false;
      let lastSerialized = '';
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      let syncInterval: ReturnType<typeof setInterval> | null = null;
      let pingInterval: ReturnType<typeof setInterval> | null = null;

      const channelName = `admin-realtime-${crypto.randomUUID()}`;
      const channel = supabase.channel(channelName);

      function sendEvent(event: string, data: unknown) {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          cleanup();
        }
      }

      async function pushSnapshot(force = false) {
        if (closed) return;
        if (inFlight) {
          pending = true;
          return;
        }

        inFlight = true;
        try {
          const snapshot = await getAdminDashboardSnapshot();
          const serialized = JSON.stringify(snapshot);
          if (force || serialized !== lastSerialized) {
            lastSerialized = serialized;
            sendEvent('snapshot', snapshot);
          }
        } catch (error) {
          console.error('SSE snapshot error:', error);
        } finally {
          inFlight = false;
          if (pending && !closed) {
            pending = false;
            void pushSnapshot();
          }
        }
      }

      function scheduleSnapshot() {
        if (closed || debounceTimer) return;
        debounceTimer = setTimeout(() => {
          debounceTimer = null;
          void pushSnapshot();
        }, 120);
      }

      cleanup = () => {
        if (closed) return;
        closed = true;
        if (debounceTimer) clearTimeout(debounceTimer);
        if (syncInterval) clearInterval(syncInterval);
        if (pingInterval) clearInterval(pingInterval);
        request.signal.removeEventListener('abort', cleanup);
        void supabase.removeChannel(channel).catch(() => {});
        try {
          controller.close();
        } catch {
          // Stream may already be closed
        }
      };

      request.signal.addEventListener('abort', cleanup);

      // Subscribe to Supabase Realtime Postgres changes on stores & events
      channel
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'stores' },
          scheduleSnapshot
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'events' },
          scheduleSnapshot
        )
        .subscribe((status) => {
          if (closed) return;
          sendEvent('status', {
            realtime: status === 'SUBSCRIBED',
            status,
          });
        });

      // Push initial snapshot immediately, then reconcile periodically
      void pushSnapshot(true);

      syncInterval = setInterval(() => {
        void pushSnapshot(false);
      }, 4000);

      pingInterval = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          cleanup();
        }
      }, 20000);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
