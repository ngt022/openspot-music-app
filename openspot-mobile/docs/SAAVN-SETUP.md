# Saavn（JioSaavn）音源 · 已配置并逐项验证

## 一、写在 `.env`

```
EXPO_PUBLIC_API_BASE_URL=https://www.jiosaavn.com/api.php
```

`.env` 已被 `.gitignore` 的 `*.env` 忽略，不会进仓库。改完**要重启 Metro**（`npx expo start -c`），
`EXPO_PUBLIC_*` 是打包期内联的，热更新不生效。

## 二、为什么是这个地址

| 候选 | 结果 |
|---|---|
| `https://www.jiosaavn.com/api.php` | **全部端点返回合法 JSON**，选它 |
| `https://saavn.dev/api/...` | TLS 连接被断 |
| `https://jiosaavn-api-privatecvc2.vercel.app` | 通了，但返回的是新式 `/search/songs` 结构，和本项目 `__call=` 约定不符 |

## 三、端点实测（客户端 `ctx=web6dot0`，逐个打过）

| `__call` | 用途 | 结果 |
|---|---|---|
| `search.getResults` | 搜歌 | 200，19848 B |
| `search.getAlbumResults` | 搜专辑 | 200，12585 B |
| `search.getArtistResults` | 搜歌手 | 200 |
| `search.getPlaylistResults` | 搜歌单 | 200 |
| `content.getTrending` | 首页榜单 | 200 |
| `song.getDetails` | **播放取流** | 200，带 `more_info.encrypted_media_url` |
| `content.getAlbumDetails` | 专辑详情 | 200，8716 B |
| `artist.getArtistMoreSong` | 歌手分页 | 200 |
| `playlist.getDetails` | 歌单详情 | 200 |
| `webapi.get` | 歌单分页 | 200，但 `ctx=wap6dot0` 下顶层没有 `songs` 键 |

`webapi.get` 那条是原项目的已知降级路径：代码里 `extractSongsFromEntityResponse` 取不到就走
`getPlaylistSongs()` 兜底，所以功能不会断，只是歌单分页会一次拿全。

## 四、播放链路端到端验过

1. `song.getDetails&pids=QcfFd62t` → 拿到 `encrypted_media_url`
2. 按代码里的 DES 参数（key `38346591` / iv `00000000` / ECB / Pkcs7）解密 → `_96` 替成 `_320`
3. 解密结果：`https://aac.saavncdn.com/320/4d91932291471256b3c9313360ebb834_320.mp4`
4. `HEAD` 该地址 → **HTTP 200，`audio/mp4`，12,856,702 字节**

原项目的反代 `nextjs-proxy-gamma.vercel.app/api/proxy` 也实测是通的（POST 回 200、body 8144 B），
所以 `song.getDetails` 以外的端点走代理也不会卡在代理上。

## 五、默认音源

`lib/music-api.ts` 的 `getProvider()` 默认仍是 `saavn`，与本配置一致，**不用改代码**。
装好后打开就是 Saavn。
