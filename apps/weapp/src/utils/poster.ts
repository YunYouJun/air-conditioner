/**
 * Minimal Skyline `<snapshot>` node interface required for capturing PNG buffers.
 */
export interface SnapshotNodeLike {
  takeSnapshot: (options: {
    type: 'arraybuffer' | 'file'
    format: 'png' | 'rgba'
    success?: (res: { data?: ArrayBuffer, tempFilePath?: string }) => void
    fail?: (err: unknown) => void
  }) => void
}

/**
 * Minimal WeChat `FileSystemManager` subset used for writing and cleaning temp poster files.
 */
export interface PosterFsLike {
  writeFile: (options: {
    filePath: string
    data: ArrayBuffer
    encoding?: 'binary' | 'utf8' | 'base64'
    success?: () => void
    fail?: (err: unknown) => void
  }) => void
  unlink?: (options: {
    filePath: string
    success?: () => void
    fail?: (err: unknown) => void
  }) => void
}

/**
 * Result of calling `wx.showShareImageMenu`.
 */
export type ShareImageMenuOutcome = 'shared' | 'cancelled' | 'unsupported' | 'failed'

/**
 * Dependencies injectable for unit testing snapshot capture outside WeChat runtime.
 */
export interface CaptureSnapshotDeps {
  fs?: PosterFsLike
  userDataPath?: string
  now?: () => number
}

/**
 * Options for opening WeChat's native image share sheet.
 */
export interface OpenShareImageMenuOptions {
  entrancePath?: string
  showShareImageMenu?: (options: {
    path: string
    needShowEntrance?: boolean
    entrancePath?: string
    success?: () => void
    fail?: (err: unknown) => void
  }) => void
}

/**
 * Check whether a WeChat API failure object represents user cancellation.
 *
 * @param err - Error object returned by a WeChat API fail callback
 * @returns True if the failure was triggered by user cancellation
 */
export function isWxCancelError(err: unknown): boolean {
  if (!err || typeof err !== 'object')
    return false
  const msg = (err as { errMsg?: unknown }).errMsg
  return typeof msg === 'string' && msg.toLowerCase().includes('cancel')
}

function getDefaultFs(): PosterFsLike | undefined {
  if (typeof wx !== 'undefined' && typeof wx.getFileSystemManager === 'function')
    return wx.getFileSystemManager() as unknown as PosterFsLike
  return undefined
}

function getDefaultUserDataPath(): string | undefined {
  if (typeof wx !== 'undefined' && wx.env && typeof wx.env.USER_DATA_PATH === 'string')
    return wx.env.USER_DATA_PATH
  return undefined
}

/**
 * Capture a Skyline `<snapshot>` node to a PNG file in `USER_DATA_PATH`.
 *
 * @param snapshotNode - Resolved `<snapshot>` node instance from `SelectorQuery`
 * @param deps - Optional filesystem, path, and clock overrides for testing
 * @returns Absolute Mini Program temp file path to the written PNG
 */
export function captureSnapshotToFile(
  snapshotNode: SnapshotNodeLike,
  deps?: CaptureSnapshotDeps,
): Promise<string> {
  const fs = deps?.fs ?? getDefaultFs()
  const userDataPath = deps?.userDataPath ?? getDefaultUserDataPath()
  const now = deps?.now ?? Date.now

  if (!fs || typeof fs.writeFile !== 'function' || !userDataPath)
    return Promise.reject(new Error('FileSystemManager or USER_DATA_PATH is unavailable'))

  return new Promise((resolve, reject) => {
    try {
      snapshotNode.takeSnapshot({
        type: 'arraybuffer',
        format: 'png',
        success: (res) => {
          const data = res?.data
          if (!(data instanceof ArrayBuffer) || data.byteLength === 0) {
            reject(new Error('takeSnapshot returned empty image buffer'))
            return
          }

          const filePath = `${userDataPath}/ac-poster-${now()}.png`
          fs.writeFile({
            filePath,
            data,
            encoding: 'binary',
            success: () => resolve(filePath),
            fail: err => reject(err instanceof Error ? err : new Error(String((err as { errMsg?: unknown })?.errMsg ?? err))),
          })
        },
        fail: (err) => {
          reject(err instanceof Error ? err : new Error(String((err as { errMsg?: unknown })?.errMsg ?? err)))
        },
      })
    }
    catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)))
    }
  })
}

/**
 * Best-effort cleanup for a previously generated temporary poster PNG file.
 *
 * @param filePath - Path previously written inside `USER_DATA_PATH`
 * @param fs - Optional filesystem manager override
 */
export function removeTempPosterFile(filePath: string | undefined, fs?: PosterFsLike): void {
  if (!filePath)
    return
  const targetFs = fs ?? getDefaultFs()
  if (!targetFs || typeof targetFs.unlink !== 'function')
    return

  try {
    targetFs.unlink({
      filePath,
      fail: () => {},
    })
  }
  catch {
    // Ignore cleanup errors for stale temporary files
  }
}

/**
 * Open WeChat's native image share menu (no album write permission or privacy API required).
 *
 * @param filePath - Local PNG path produced by `captureSnapshotToFile`
 * @param options - Optional Mini Program entrance path and API override
 * @returns Semantic outcome indicating shared, cancelled, unsupported, or failed
 */
export function openShareImageMenu(
  filePath: string,
  options?: OpenShareImageMenuOptions,
): Promise<ShareImageMenuOutcome> {
  const showMenu = options?.showShareImageMenu
    ?? (typeof wx !== 'undefined' && typeof wx.showShareImageMenu === 'function'
      ? wx.showShareImageMenu.bind(wx)
      : undefined)

  if (!showMenu)
    return Promise.resolve('unsupported')

  return new Promise((resolve) => {
    try {
      showMenu({
        path: filePath,
        needShowEntrance: true,
        entrancePath: options?.entrancePath,
        success: () => resolve('shared'),
        fail: err => resolve(isWxCancelError(err) ? 'cancelled' : 'failed'),
      })
    }
    catch {
      resolve('failed')
    }
  })
}
