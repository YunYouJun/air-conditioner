import type { PosterFsLike, SnapshotNodeLike } from '../utils/poster'
import { describe, expect, it, vi } from 'vitest'
import {
  captureSnapshotToFile,
  isWxCancelError,
  openShareImageMenu,
  removeTempPosterFile,
} from '../utils/poster'

describe('weapp poster utilities', () => {
  it('detects WeChat cancellation errors case-insensitively', () => {
    expect(isWxCancelError({ errMsg: 'showShareImageMenu:fail cancel' })).toBe(true)
    expect(isWxCancelError({ errMsg: 'request:fail Cancel by user' })).toBe(true)
    expect(isWxCancelError({ errMsg: 'showShareImageMenu:fail auth deny' })).toBe(false)
    expect(isWxCancelError(null)).toBe(false)
  })

  it('captures a Skyline snapshot ArrayBuffer to USER_DATA_PATH', async () => {
    const buffer = new Uint8Array([137, 80, 78, 71]).buffer
    const writeFile = vi.fn(({ success }) => success?.())
    const takeSnapshot = vi.fn(({ success }) => success?.({ data: buffer }))

    const node: SnapshotNodeLike = { takeSnapshot }
    const fs: PosterFsLike = { writeFile }

    const filePath = await captureSnapshotToFile(node, {
      fs,
      userDataPath: 'wxfile://usr',
      now: () => 1700000000000,
    })

    expect(filePath).toBe('wxfile://usr/ac-poster-1700000000000.png')
    expect(takeSnapshot).toHaveBeenCalledWith(expect.objectContaining({
      type: 'arraybuffer',
      format: 'png',
    }))
    expect(writeFile).toHaveBeenCalledWith(expect.objectContaining({
      filePath: 'wxfile://usr/ac-poster-1700000000000.png',
      data: buffer,
      encoding: 'binary',
    }))
  })

  it('rejects when snapshot buffer is empty or FileSystemManager fails', async () => {
    const emptyNode: SnapshotNodeLike = {
      takeSnapshot: ({ success }) => success?.({ data: new ArrayBuffer(0) }),
    }
    await expect(
      captureSnapshotToFile(emptyNode, {
        fs: { writeFile: vi.fn() },
        userDataPath: 'wxfile://usr',
      }),
    ).rejects.toThrow('empty image buffer')

    const failingNode: SnapshotNodeLike = {
      takeSnapshot: ({ fail }) => fail?.({ errMsg: 'takeSnapshot:fail render error' }),
    }
    await expect(
      captureSnapshotToFile(failingNode, {
        fs: { writeFile: vi.fn() },
        userDataPath: 'wxfile://usr',
      }),
    ).rejects.toThrow('render error')
  })

  it('unlinks temporary poster files without throwing on errors', () => {
    const unlink = vi.fn(() => {
      throw new Error('permission error')
    })
    expect(() => removeTempPosterFile('wxfile://usr/ac-poster-1.png', { writeFile: vi.fn(), unlink })).not.toThrow()
    expect(unlink).toHaveBeenCalledWith(expect.objectContaining({ filePath: 'wxfile://usr/ac-poster-1.png' }))

    const missingUnlink = vi.fn()
    removeTempPosterFile(undefined, { writeFile: vi.fn(), unlink: missingUnlink })
    expect(missingUnlink).not.toHaveBeenCalled()
  })

  it('maps showShareImageMenu outcomes cleanly', async () => {
    expect(await openShareImageMenu('wxfile://usr/a.png', { showShareImageMenu: undefined })).toBe('unsupported')

    const sharedMenu = vi.fn(({ success }) => success?.())
    expect(
      await openShareImageMenu('wxfile://usr/a.png', {
        entrancePath: '/pages/index/index?status=1',
        showShareImageMenu: sharedMenu,
      }),
    ).toBe('shared')
    expect(sharedMenu).toHaveBeenCalledWith(expect.objectContaining({
      path: 'wxfile://usr/a.png',
      needShowEntrance: true,
      entrancePath: '/pages/index/index?status=1',
    }))

    expect(
      await openShareImageMenu('wxfile://usr/a.png', {
        showShareImageMenu: ({ fail }) => fail?.({ errMsg: 'showShareImageMenu:fail cancel' }),
      }),
    ).toBe('cancelled')

    expect(
      await openShareImageMenu('wxfile://usr/a.png', {
        showShareImageMenu: ({ fail }) => fail?.({ errMsg: 'showShareImageMenu:fail invalid path' }),
      }),
    ).toBe('failed')
  })
})
