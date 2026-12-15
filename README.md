[Open PurrTempo in English](https://ruchengloria.github.io/guitar-tuner/?lang=en) · [中文](https://ruchengloria.github.io/guitar-tuner/?lang=zh)

Switch languages with the button in the header. Your device remembers the last choice. Both languages work offline after the initial download.

# 弦音 · 调音器与节拍器

[打开弦音](https://ruchengloria.github.io/guitar-tuner/) · 手机和电脑均可使用，无需账号。音频仅在本机处理。

## 调音

选择乐器和定弦，点「开始调音」并允许麦克风。一次只奏一根空弦，等指针稳定后微调。误差在 ±5 音分内显示已调准。点音名锁弦，再点试听可播放参考音。播放参考音会关闭麦克风。

包含 40 套预设，另有自由测音和自定义模式。自定义按屏幕顺序输入音名，如 G2 C3 F#3 Bb3。支持 1–88 个音名、G#0 至 C7，A4 可调 415–466 Hz。使用十二平均律。传统乐器、特殊琴型和不同弦组可能有其他定弦，请先核对八度。低频拾音受手机麦克风影响，跳八度时请用参考音核对。

## 节拍器

30–260 BPM，可滑动、输入或点按测速。支持 2/4、3/4、4/4、5/4、6/8、7/4。6/8 按附点四分音符计速，每拍三响，开启重音时第 1 响强、第 4 响次强。切换工具或离开页面会停止音频。

## 离线

首次联网打开，等底部显示「离线可用」。iPhone 用 Safari 分享菜单添加到主屏幕，安卓用 Chrome 菜单安装。再从主屏幕联网打开一次，确认缓存完成。浏览器清理缓存后需重新联网。电脑也可用 Chrome 打开下载的 docs/index.html。

## 开发

使用 Node.js 运行 `node build.js` 和 `node test.js`。web 目录包含页面、检测算法和交互逻辑。更新网页时更换 docs/sw.js 的版本号，将 docs 的内容发布到 gh-pages 根目录。mini 目录单独保留早期小红书六弦吉他实验版。

代码与插画采用 MIT License。界面字体为 [小赖字体](https://github.com/lxgw/kose-font) 的精简版，遵循 [SIL OFL 1.1](docs/OFL.txt)。
