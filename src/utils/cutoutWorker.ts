import { preload, segmentForeground, type Config as BgRemovalConfig } from '@imgly/background-removal';

export type CutoutWorkerRequest =
  | {
      type: 'preload';
      model: 'isnet_quint8' | 'isnet_fp16';
    }
  | {
      type: 'segment';
      id: number;
      imageBuffer: ArrayBuffer;
      mimeType: string;
      model: 'isnet_quint8' | 'isnet_fp16';
    };

export type CutoutWorkerResponse =
  | {
      type: 'progress';
      id: number;
      key: string;
      current: number;
      total: number;
    }
  | {
      type: 'result';
      id: number;
      alphaPngBuffer: ArrayBuffer;
    }
  | {
      type: 'error';
      id: number;
      message: string;
    };

type ProgressCallback = (key: string, current: number, total: number) => void;

// Shared progress subscribers so any queued segment call receives live fetch progress during preload
const activeProgressSubscribers = new Set<ProgressCallback>();

function broadcastProgress(key: string, current: number, total: number): void {
  activeProgressSubscribers.forEach((cb) => {
    try {
      cb(key, current, total);
    } catch {
      // ignore subscriber errors
    }
  });
}

function buildConfig(
  model: 'isnet_quint8' | 'isnet_fp16',
  onProgress?: ProgressCallback
): BgRemovalConfig {
  return {
    model,
    // Always use SIMD WASM CPU: avoids 23MB WebGPU JSEP download, shader stall, and mobile GPU driver tile artifacts
    device: 'cpu',
    proxyToWorker: false,
    rescale: true,
    output: {
      format: 'image/png',
      quality: 1,
    },
    ...(onProgress ? { progress: onProgress } : {}),
  };
}

let queue: Promise<void> = Promise.resolve();
let preloadStartedFor: Set<string> = new Set();

self.onmessage = (event: MessageEvent<CutoutWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'preload') {
    if (preloadStartedFor.has(msg.model)) return;
    preloadStartedFor.add(msg.model);
    queue = queue
      .then(async () => {
        await preload(buildConfig(msg.model, broadcastProgress)).catch(() => {
          preloadStartedFor.delete(msg.model);
        });
      })
      .catch(() => {
        preloadStartedFor.delete(msg.model);
      });
    return;
  }

  if (msg.type === 'segment') {
    const emitProgress: ProgressCallback = (key, current, total) => {
      const payload: CutoutWorkerResponse = {
        type: 'progress',
        id: msg.id,
        key,
        current,
        total,
      };
      self.postMessage(payload);
    };

    activeProgressSubscribers.add(emitProgress);

    queue = queue
      .then(async () => {
        const inputBlob = new Blob([msg.imageBuffer], { type: msg.mimeType });
        const outBlob = await segmentForeground(
          inputBlob,
          buildConfig(msg.model, emitProgress)
        );
        const outBuf = await outBlob.arrayBuffer();
        const resultMsg: CutoutWorkerResponse = {
          type: 'result',
          id: msg.id,
          alphaPngBuffer: outBuf,
        };
        (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage(
          resultMsg,
          [outBuf]
        );
      })
      .catch((err) => {
        const errMsg: CutoutWorkerResponse = {
          type: 'error',
          id: msg.id,
          message: err instanceof Error ? err.message : 'Background segmentation worker failed',
        };
        self.postMessage(errMsg);
      })
      .finally(() => {
        activeProgressSubscribers.delete(emitProgress);
      });
  }
};
