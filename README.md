# RustLeaf 🍃

Trình soạn thảo LaTeX desktop phong cách **Overleaf** viết bằng **Rust + Tauri v2 + React + CodeMirror 6 + PDF.js**, chạy gốc trên cả **Linux** và **Windows**, tích hợp sẵn **dịch thuật Anh ↔ Việt thông minh (LaTeX-Aware)**.

## Tính năng chính

1. **Giao diện 3 khung giống Overleaf:**
   - **Trái:** Cây thư mục dự án (tạo/xóa file & thư mục), mẫu dự án Overleaf có sẵn (`Academic Paper`, `Báo cáo Tiếng Việt`, `IEEE`, `Beamer`, `Blank`), và **Mục lục tài liệu (Document Outline)** nhảy thẳng tới dòng `\section` / `\subsection`.
   - **Giữa:** Trình soạn thảo **CodeMirror 6** với highlight cú pháp LaTeX, gợi ý snippet (`\section`, `\begin{equation}`, `\begin{figure}`, `\frac`, ...), phím tắt `Ctrl+S` (Lưu) và `Ctrl+Enter` (Biên dịch).
   - **Phải:** Trình xem **PDF.js** tích hợp (phóng to/thu nhỏ, tải PDF) + ngăn **Logs & Diagnostics** liệt kê lỗi/cảnh báo có số dòng (click để nhảy thẳng đến dòng lỗi).

2. **Biên dịch LaTeX đa engine (Linux & Windows):**
   - Hỗ trợ **Tectonic** (viết bằng Rust, tự động tải gói LaTeX, hỗ trợ Unicode Tiếng Việt rất tốt) làm engine ưu tiên.
   - Tự động fallback sang **XeLaTeX**, **Latexmk**, hoặc **pdfLaTeX** cài sẵn trên hệ thống (TeX Live / MiKTeX).

3. **Dịch Anh ↔ Việt thông minh (LaTeX-Aware) viết bằng Rust:**
   - Tự động **bảo vệ** toàn bộ công thức toán (`$...$`, `$$...$$`, `\[...\]`, `\begin{equation}`, `\begin{align}`...), lệnh LaTeX (`\cite`, `\ref`, `\label`, `\includegraphics`, `\begin`, `\end`...), comment `%` và preamble trước khi dịch — chỉ dịch phần nội dung tự nhiên (bao gồm tiêu đề trong `\section{}`, `\textbf{}`, `\caption{}`, `\title{}`).
   - Hỗ trợ **4 nguồn dịch**:
     - **Google Translate miễn phí** (dùng ngay không cần API key)
     - **Google Gemini API** (dịch học thuật chất lượng cao)
     - **OpenAI / Compatible API** (OpenAI, DeepSeek, Groq, vLLM...)
     - **Ollama Local** (chạy 100% offline)
   - Chế độ thao tác linh hoạt: dịch đoạn bôi đen hoặc toàn bộ file, thay thế tại chỗ, chèn ngay bên dưới, hoặc **lưu thành file song ngữ** (`*_vi.tex` / `*_en.tex`), kèm tùy chọn tự thêm `\usepackage{fontspec}` để biên dịch Tiếng Việt.

## Cài đặt trình biên dịch LaTeX (khuyên dùng Tectonic)

- **Linux:**
  ```bash
  curl --proto '=https' --tlsv1.2 -fsSL https://drop-sh.fullyjustified.net | sh
  sudo mv tectonic /usr/local/bin/
  ```
- **Windows (PowerShell):**
  ```powershell
  winget install Tectonic.Tectonic
  # hoặc dùng scoop: scoop install tectonic
  ```
*(Hoặc dùng TeX Live / MiKTeX có sẵn `xelatex` / `pdflatex`.)*

## Chạy ngay sau khi `git clone` (Không cần cài `.deb`/`.msi`, không cần biên dịch)

- **Linux:**
  ```bash
  git clone https://github.com/minwell09/rustleaf.git
  cd rustleaf
  ./run.sh
  ```
- **Windows:**
  ```powershell
  git clone https://github.com/minwell09/rustleaf.git
  cd rustleaf
  .\run.bat
  ```
*(Lần đầu chạy, script sẽ tự tải file thực thi portable ~10 MB từ GitHub Releases trong vài giây và mở ứng dụng ngay lập tức. Dùng `./run.sh --update` để cập nhật bản mới nhất, hoặc `./run.sh --dev` nếu muốn chạy từ mã nguồn.)*

## Tối ưu tốc độ biên dịch LaTeX
- **Xem nhanh (0ms):** Tab mặc định hiển thị tức thì tiêu đề, mục lục, danh sách và công thức toán ngay khi bạn gõ.
- **Biên dịch nhanh (Fast 1-pass):** Bật mặc định trong Cài đặt (`--keep-intermediates --reruns 0` cho Tectonic và ưu tiên `pdflatex` ~0.3s cho tài liệu tiếng Anh thuần ASCII), nhanh gấp 3–5 lần so với biên dịch đa lượt.

## Chạy ở chế độ phát triển (Dev)

```bash
npm install
npm run tauri dev
```

## Build bộ cài cho Linux & Windows

- **Trên máy cục bộ:**
  ```bash
  npm run tauri build
  ```
- **Tự động bằng GitHub Actions:**
  Push repo lên GitHub, workflow `.github/workflows/release.yml` sẽ tự động build và xuất artifact:
  - **Linux:** `.deb` và `.AppImage`
  - **Windows:** `.msi` và `.exe` (NSIS)
