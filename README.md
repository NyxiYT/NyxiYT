<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <img src="assets/header-light.svg" width="100%" alt="NyxiYT">
</picture>

**Windows apps, browser extensions and userscripts.**

I build small tools that do one job well and stay out of the way. Most of my time goes into **YT Download Manager**, where a Chrome extension and a native Windows app work as one product.

## Featured

### [YT Download Manager](https://github.com/NyxiYT/yt-download-manager)

<a href="https://github.com/NyxiYT/yt-download-manager"><img src="assets/ytdm.webp" width="100%" alt="YT Download Manager: the download panel in the toolbar under a YouTube video, next to the Windows app window"></a>

A free YouTube downloader for Windows. The extension puts a toolbar under every video and Short; the tray app does the downloading, up to 8K or straight to MP3, and keeps going after the tab is closed.

- Fetches streams itself in parallel ranged pieces with resume, and backs off while the video you are watching needs the bandwidth.
- x64 and x86 installers bundle yt-dlp, FFmpeg and a JavaScript runtime. The app updates itself and checks every update against the release checksums.
- Each release is built and smoke-tested on several Windows versions in GitHub Actions before it publishes, then lands in a Scoop bucket.
- The extension and the app speak 10 languages.

<sub>C# · .NET Framework 4.8 · WinForms · JavaScript (Manifest V3) · yt-dlp · FFmpeg · Astro · GitHub Actions</sub>

[Repository](https://github.com/NyxiYT/yt-download-manager) · [Website](https://nyxiyt.github.io/yt-download-manager/) · [Latest release](https://github.com/NyxiYT/yt-download-manager/releases/latest)

### Userscripts

**[Stake Censor](https://github.com/NyxiYT/stake-censor)**<br>
Blurs Stake logos and branding in real time so streams and recordings stay platform-safe. Injects its CSS before first paint and follows the site's client-side navigation.<br>
<sub>JavaScript · Tampermonkey</sub>

**[Monkeytype Force Correct](https://github.com/NyxiYT/monkeytype-force-correct-userscript)**<br>
Catches `beforeinput` in the capture phase, ahead of Monkeytype's own handler, and swaps each keystroke for the expected character. F8 toggles it mid-test.<br>
<sub>JavaScript · Tampermonkey · Violentmonkey</sub>

## Stack

| Area | Tools |
| :-- | :-- |
| Languages | C#, JavaScript, TypeScript, Python, PowerShell |
| Desktop | .NET Framework 4.8, WinForms, Win32 API |
| Browser | Chrome extensions (Manifest V3), userscripts |
| Web | Astro, Tailwind CSS, Playwright, Lighthouse CI |
| Media | yt-dlp, FFmpeg |
| Shipping | GitHub Actions, Scoop, ESLint |

## Recently shipped

<!-- activity:start -->
| Release | Project | Published |
| :-- | :-- | :-- |
| [`v1.13.3`](https://github.com/NyxiYT/yt-download-manager/releases/tag/v1.13.3) | [yt-download-manager](https://github.com/NyxiYT/yt-download-manager) | Nov 28, 2026 |
| [`v1.13.2`](https://github.com/NyxiYT/yt-download-manager/releases/tag/v1.13.2) | [yt-download-manager](https://github.com/NyxiYT/yt-download-manager) | Nov 28, 2026 |
| [`v1.12.0`](https://github.com/NyxiYT/yt-download-manager/releases/tag/v1.12.0) | [yt-download-manager](https://github.com/NyxiYT/yt-download-manager) | Oct 13, 2026 |

<sub>11 releases across 3 public projects · 348 release downloads · last push Nov 28, 2026</sub>
<!-- activity:end -->

## Contact

Questions, bugs and ideas work best as an issue on the project they concern. For YT Download Manager: [open an issue](https://github.com/NyxiYT/yt-download-manager/issues/new/choose).
