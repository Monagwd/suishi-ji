# 岁时记

![岁时记](docs/cover.jpg)

一本能贴贴纸的手账日历：二十四节气、传统节日、农历、生日和纪念日，每天一页可以写字、贴照片、贴贴纸和胶带。

**👉 直接打开用：<https://monagwd.github.io/suishi-ji/>**（手机上打开体验最好）

| 节气与快到的日子 | 月历 | 一天一页 | 贴纸 |
|:---:|:---:|:---:|:---:|
| <img src="docs/month-top.jpg" width="200"> | <img src="docs/calendar.jpg" width="200"> | <img src="docs/journal.jpg" width="200"> | <img src="docs/stickers.jpg" width="200"> |

<sub>截图里的日记、生日和纪念日都是示例数据。</sub>

- **纯前端**：一个 `index.html`，不需要服务器、不需要账号。直接双击打开，或放到任何静态托管上（GitHub Pages 就行）。
- **数据只在你的浏览器里**：文字和设置存在 localStorage，照片存在 IndexedDB（会缩到 1600px 以内）。换浏览器、清除网站数据就没了，请自己留意备份。
- **手机优先**：按手机宽度设计；贴纸和胶带可以拖动，双指缩放旋转，拖角上的小圆点调大小和角度，双击复原。

## 能做什么

- 月历：节气、节日、农历初一十五、你自己加的日子（生日、纪念日，可按农历）一眼看到
- 每天一页手账：标题、正文、照片、贴纸、胶带，几种纸样和字体可选
- 我们的日子：填上「在一起的那天」，就会显示在一起第几天和下一个纪念日；不填就不显示
- 计划：给某天记一件要做的事

## 本地运行

```sh
# 任意静态服务器都行，例如
npx serve .
# 或
python -m http.server
```

直接用 `file://` 打开也能用，但部分浏览器在 `file://` 下不给 IndexedDB，照片可能存不了，建议起个本地服务器。

## 农历数据

`js/lunar-data.js` 是预先算好的表，覆盖 **2025-12 到 2041-02**。想延长：

```sh
pip install lunar_python
python tools/gen_lunar_data.py 2025-12-01 2060-12-31
```

## 字体

页面用 Google Fonts 上的免费手写字体（Long Cang 等）。如果你有自己喜欢、且有权使用的字体，可以自己加一条 `@font-face`，再在 `FONTS` 列表里加一项。

## 许可 · License

**绝对不能商用。**

- 程序代码采用 **PolyForm Noncommercial License 1.0.0**（见 [LICENSE](LICENSE)）：可以自己用、可以改、可以分享，**不能用于任何商业用途**。
- `stickers/` 里的 130 张贴纸是作者原创（作者构思、用 AI 绘图工具生成），同样**只许非商业使用**：不能拿去卖、不能做成周边或付费素材包、不能放进收费的 App 或服务里。
- 转载或二次分发时，必须保留 LICENSE 和其中的 `Required Notice: Copyright Monagwd` 这一行。

想商用？请先联系作者取得书面许可。

Code and stickers are licensed under the PolyForm Noncommercial License 1.0.0. **No commercial use of any kind**, including selling the stickers or bundling them in paid products.

Copyright © 2026 Monagwd
