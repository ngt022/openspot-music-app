# OpenSpot 音源：项目自带的那份（不是缺配置）

上一轮我说「音源 API 地址得自己填」是错的。实测结论如下。

## 一、两个音源，都不靠你填环境变量

| 音源 | 代码 | 地址从哪来 | 要不要 `.env` |
|---|---|---|---|
| **YouTube Music** | [`lib/ytmusic-api.ts`](lib/ytmusic-api.ts) | 运行时从仓库公开配置拉 **39 个 Invidious 实例**，30 分钟刷新一次，记住上一个可用的 | **完全不用** |
| **Saavn（JioSaavn）** | [`lib/api.ts`](lib/api.ts) | `EXPO_PUBLIC_API_BASE_URL` 指向社区自建的反代 | 原作者只把地址放在 Telegram，模板里**不给值** |

Invidious 那一侧是**开箱即用**的，配置地址写死在代码里：

```
https://raw.githubusercontent.com/BlackHatDevX/openspot-config/refs/heads/main/ytmusicextraapi.json
```

我刚才拉过，HTTP 200，返回 `ytmusic_extra_apis` 共 39 个实例（`inv.nadeko.net`、`invidious.f5.si`、
`yewtu.be` …），`apistatus.json` 里 `ytmusic` / `saavn` 都是 `disabled: false`。
再挑几个实例打真实搜索接口 `/api/v1/search?q=…&type=video&fields=videoId,title`：

| 实例 | 结果 |
|---|---|
| `invidious.f5.si` | **HTTP 200，20 条** |
| `inv.nadeko.net` | 403（需代理/会话） |
| `invidious.nerdvpn.de` | 403 |
| `yewtu.be` | TLS 连接被断 |

所以只要 **Settings 里把音源切到 YouTube (Beta)**，这台机器上就能直接搜、直接播——不用任何环境变量。
（切的时候会弹 Beta 提示，那是原设计，不是故障。）

## 二、我截图里那个报错是什么

搜索页显示 `MusicApi search failed: unknown`，是 **Saavn 通道**在报错：`EXPO_PUBLIC_API_BASE_URL` 为空时
`buildApiUrl()` 里 `new URL('')` 会抛，异常被包成 unknown。**UI 皮肤与它无关**，但在没配地址的机器上，
默认音源恰好是 Saavn，于是首屏看起来「搜不了」。

## 三、代码层面动过的两处（都与音源有关）

1. **`lib/spotify-import.ts`**：原来在模块顶层 `throw new Error('EXPO_PUBLIC_SPOTIFY_FETCHER_DOMAIN …')`。
   这个文件被「资料库」页静态导入，只要没有那个变量，**整屏白**。已改成不抛、调用导入时才返回失败并提示。
2. **`lib/api.ts`**：`process.env.EXPO_PUBLIC_API_BASE_URL` 补 `?? ''`（TS 严格模式下的类型错误，行为不变）。

两处都没有改搜索/播放逻辑。

## 四、想让 Saavn 也能用的三条路（按省事程度）

1. **不配，直接用 YouTube Music**：Settings → 音源 → YouTube (Beta)。实测可用。
2. **要 Saavn**：`openspot-mobile/.env` 里加一行（该文件已被 `.gitignore` 的 `*.env` 忽略，不会进仓库）：
   ```
   EXPO_PUBLIC_API_BASE_URL=https://<你的-saavn-反代>/api.php
   ```
   任何兼容 `__call=` 调用的 jiosaavn-api 部署都行；`EXPO_PUBLIC_YT_API_INSTANCES` 是可选的自备实例列表，
   不填就走上面那 39 个。
3. **想让它默认就落在能用的那条上**：我可以把 provider 的初始值从 `saavn` 改成 `ytmusic`（`lib/music-api.ts`
   的 `getProvider()` 兜底），这样新装即开即用，不用先去设置里切。

要第 3 条我现在就改，一行的事。
