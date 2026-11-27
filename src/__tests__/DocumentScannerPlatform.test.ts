import { Platform } from 'react-native';
import { DocumentScannerPlatform } from '../DocumentScannerPlatform';
import type {
  NativeDocumentScannerOptions,
  NativeDocumentScanningResult,
  Spec,
} from '../NativeGoapptivDocumentScanner';
import { DocumentFormat, ScannerMode, type DocumentScanningResult } from '..';

jest.mock('../NativeGoapptivDocumentScanner', () => ({
  __esModule: true,
  default: {},
}));

const storedScan: NativeDocumentScanningResult = {
  pdf: null,
  images: ['/data/user/0/app/cache/scan_1.jpg'],
};

/** Lets pending promise callbacks run. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * Mimics the native module. By default it hands out [stored] once, then
 * nothing, like the Android side.
 */
function fakeNative(stored: NativeDocumentScanningResult | null = null) {
  let pending = stored;
  let lostScanListener: (() => void) | null = null;
  const calls: string[] = [];
  const native = {
    getPicture: jest.fn(async () => null),
    getPictureFromGallery: jest.fn(async () => null),
    startDocumentScanner: jest.fn(
      async (
        _id: string,
        _options: NativeDocumentScannerOptions,
        _tag: string | null
      ): Promise<NativeDocumentScanningResult> => storedScan
    ),
    closeDocumentScanner: jest.fn(async (_id: string) => {}),
    takeLostScanResult: jest.fn(async () => {
      calls.push('takeLostScanResult');
      const result = pending;
      pending = null;
      return result;
    }),
    onLostScanResultAvailable: jest.fn((listener: () => void) => {
      lostScanListener = listener;
      return { remove: () => (lostScanListener = null) };
    }),
  };
  return {
    native: native as unknown as Spec & typeof native,
    calls,
    /** Stores a scan, as native code does after the app was killed. */
    store(result: NativeDocumentScanningResult) {
      pending = result;
    },
    /** Mimics native code telling JavaScript that it has just stored a lost scan. */
    notifyLostScanAvailable() {
      lostScanListener?.();
    },
  };
}

function setPlatform(os: 'ios' | 'android') {
  jest.replaceProperty(Platform, 'OS', os);
}

afterEach(() => jest.restoreAllMocks());

// These take the iOS path, like the reference's tests on the test host.
describe.each(['getPicture', 'getPictureFromGallery'] as const)(
  '%s',
  (method) => {
    beforeEach(() => setPlatform('ios'));

    it('returns the saved file path', async () => {
      const { native } = fakeNative();
      native[method].mockResolvedValue(
        'file:///var/mobile/Library/scan.jpg' as never
      );
      const platform = new DocumentScannerPlatform(native);

      expect(await platform[method]()).toBe('/var/mobile/Library/scan.jpg');
      expect(native[method]).toHaveBeenCalledTimes(1);
    });

    it('decodes characters escaped in the file URL', async () => {
      const { native } = fakeNative();
      native[method].mockResolvedValue(
        'file:///var/mobile/My%20Docs/scan.jpg' as never
      );

      expect(await new DocumentScannerPlatform(native)[method]()).toBe(
        '/var/mobile/My Docs/scan.jpg'
      );
    });

    it('returns null when the user cancels', async () => {
      const { native } = fakeNative();

      expect(await new DocumentScannerPlatform(native)[method]()).toBeNull();
    });

    it('passes on native errors such as refused camera access', async () => {
      const { native } = fakeNative();
      const error = Object.assign(new Error('Camera access was denied'), {
        code: 'DocumentScanner',
      });
      native[method].mockRejectedValue(error as never);

      await expect(new DocumentScannerPlatform(native)[method]()).rejects.toBe(
        error
      );
    });

    it('is not supported on Android', async () => {
      setPlatform('android');
      const { native } = fakeNative();

      await expect(
        new DocumentScannerPlatform(native)[method]()
      ).rejects.toThrow(
        `${method}() is not supported on Android. Use scanDocument() instead.`
      );
      expect(native[method]).not.toHaveBeenCalled();
    });
  }
);

describe('scanDocument', () => {
  it('sends every option, with defaults filled in', async () => {
    const { native } = fakeNative();
    const platform = new DocumentScannerPlatform(native);

    await platform.scanDocument({}, null);
    await platform.scanDocument(
      {
        documentFormat: DocumentFormat.pdf,
        pageLimit: 3,
        mode: ScannerMode.fullMode,
        isGalleryImport: true,
      },
      null
    );

    expect(native.startDocumentScanner.mock.calls.map((c) => c[1])).toEqual([
      { pageLimit: 1, format: 'jpeg', mode: 'base', isGalleryImport: false },
      { pageLimit: 3, format: 'pdf', mode: 'full', isGalleryImport: true },
    ]);
  });

  it('uses a fresh scanner for each scan and releases the previous one', async () => {
    const { native } = fakeNative();
    const platform = new DocumentScannerPlatform(native);

    await platform.scanDocument({}, null);
    await platform.scanDocument({}, null);

    const [first, second] = native.startDocumentScanner.mock.calls.map(
      (c) => c[0]
    );
    expect(first).not.toEqual(second);
    expect(native.closeDocumentScanner.mock.calls).toEqual([[first]]);
  });

  it('returns the scan, with missing parts filled in', async () => {
    const { native } = fakeNative();
    native.startDocumentScanner.mockResolvedValue({
      pdf: { pageCount: 2, uri: '/cache/scan.pdf' },
      images: null,
    });

    const result = await new DocumentScannerPlatform(native).scanDocument(
      {},
      null
    );

    expect(result).toEqual({
      pdf: { pageCount: 2, uri: '/cache/scan.pdf' },
      images: [],
      tag: null,
    });
  });

  it('sends the tag with the scan request and returns it', async () => {
    const { native } = fakeNative();
    native.startDocumentScanner.mockImplementation(
      async (_id, _options, tag) => ({
        ...storedScan,
        tag,
      })
    );

    const result = await new DocumentScannerPlatform(native).scanDocument(
      {},
      'customer-proof:42'
    );

    expect(native.startDocumentScanner.mock.calls[0]?.[2]).toBe(
      'customer-proof:42'
    );
    expect(result.tag).toBe('customer-proof:42');
  });
});

describe('recovered scan results', () => {
  it('emits a scan that was stored before anyone listened', async () => {
    const { native } = fakeNative(storedScan);
    const results: DocumentScanningResult[] = [];

    new DocumentScannerPlatform(native).addRecoveredScanResultListener((r) =>
      results.push(r)
    );
    await flush();

    expect(results).toEqual([
      { pdf: null, images: storedScan.images, tag: null },
    ]);
  });

  it('emits a scan that is stored while listening', async () => {
    const fake = fakeNative();
    const results: DocumentScanningResult[] = [];
    const subscription = new DocumentScannerPlatform(
      fake.native
    ).addRecoveredScanResultListener((r) => results.push(r));
    await flush();
    expect(results).toEqual([]);

    fake.store(storedScan);
    fake.notifyLostScanAvailable();
    await flush();

    expect(results.map((r) => r.images)).toEqual([storedScan.images]);
    subscription.remove();
  });

  it('emits a stored scan only once', async () => {
    const fake = fakeNative(storedScan);
    const results: DocumentScanningResult[] = [];
    new DocumentScannerPlatform(fake.native).addRecoveredScanResultListener(
      (r) => results.push(r)
    );
    fake.notifyLostScanAvailable();
    await flush();

    expect(results).toHaveLength(1);
  });

  it('delivers each scan to every listener', async () => {
    const fake = fakeNative();
    const platform = new DocumentScannerPlatform(fake.native);
    const first: DocumentScanningResult[] = [];
    const second: DocumentScanningResult[] = [];
    platform.addRecoveredScanResultListener((r) => first.push(r));
    platform.addRecoveredScanResultListener((r) => second.push(r));
    await flush();

    fake.store(storedScan);
    fake.notifyLostScanAvailable();
    await flush();

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
  });

  it('keeps the scan stored when nobody is listening', async () => {
    const fake = fakeNative();
    const subscription = new DocumentScannerPlatform(
      fake.native
    ).addRecoveredScanResultListener(() => {});
    await flush();
    subscription.remove();
    fake.calls.length = 0;

    fake.store(storedScan);
    fake.notifyLostScanAvailable();
    await flush();

    expect(fake.calls).toEqual([]);
  });

  it('checks for a stored scan again when listening starts again', async () => {
    const fake = fakeNative();
    const platform = new DocumentScannerPlatform(fake.native);
    platform.addRecoveredScanResultListener(() => {}).remove();
    await flush();

    fake.store(storedScan);
    const results: DocumentScanningResult[] = [];
    platform.addRecoveredScanResultListener((r) => results.push(r));
    await flush();

    expect(results).toHaveLength(1);
    expect(fake.native.onLostScanResultAvailable).toHaveBeenCalledTimes(1);
  });

  it('returns the tag of a recovered scan', async () => {
    const { native } = fakeNative({ ...storedScan, tag: 'customer-proof:42' });
    const results: DocumentScanningResult[] = [];

    new DocumentScannerPlatform(native).addRecoveredScanResultListener((r) =>
      results.push(r)
    );
    await flush();

    expect(results[0]?.tag).toBe('customer-proof:42');
  });

  it('emits nothing on platforms that do not store lost scans', async () => {
    // The iOS side always answers null.
    const { native } = fakeNative(null);
    const results: unknown[] = [];
    const errors: unknown[] = [];

    new DocumentScannerPlatform(native).addRecoveredScanResultListener(
      (r) => results.push(r),
      (e) => errors.push(e)
    );
    await flush();

    expect(results).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('reports a failure to collect the scan to the error listeners', async () => {
    const { native } = fakeNative();
    const failure = new Error('boom');
    native.takeLostScanResult.mockRejectedValue(failure as never);
    const errors: unknown[] = [];

    new DocumentScannerPlatform(native).addRecoveredScanResultListener(
      () => {},
      (e) => errors.push(e)
    );
    await flush();

    expect(errors).toEqual([failure]);
  });
});
