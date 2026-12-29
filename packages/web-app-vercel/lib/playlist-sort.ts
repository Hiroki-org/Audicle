import { STORAGE_KEYS } from './constants'

/**
 * プレイリストのsortKeyをlocalStorageから取得
 * @param playlistId プレイリストID
 * @returns sortKey (例: "position", "title", "title-desc" など)
 */
export function getPlaylistSortKey(playlistId: string): string {
    if (typeof window === "undefined") return "position";
    const storageKey = `${STORAGE_KEYS.PLAYLIST_SORT_PREFIX}${playlistId}`;
    return localStorage.getItem(storageKey) || "position";
}

/**
 * プレイリストのsortKeyをlocalStorageに保存
 * @param playlistId プレイリストID
 * @param sortKey sortKey (例: "position", "title", "title-desc" など)
 */
export function setPlaylistSortKey(playlistId: string, sortKey: string): void {
    if (typeof window === "undefined") return;
    const storageKey = `${STORAGE_KEYS.PLAYLIST_SORT_PREFIX}${playlistId}`;
    try {
        localStorage.setItem(storageKey, sortKey);
    } catch (e) {
        console.warn("Failed to save playlist sort key:", e);
    }
}
