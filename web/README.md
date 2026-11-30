# داشبورد مقاله‌یاب

React + Vite + TypeScript، با کامپوننت‌های VibeFarsi (تم Graphite) و فونت
Vazirmatn به‌صورت self-host.

```bash
npm ci
npm run dev     # http://127.0.0.1:5173 ، /api به 127.0.0.1:8000 پروکسی می‌شود
npm run build   # خروجی در web/dist
npm run lint
```

ساختار:

- `src/` — پوسته‌ی اپ (`App.tsx`)، ورودی (`main.tsx`)، تم و انیمیشن‌ها (`index.css`)
- `views/` — خانه، نقشه‌ی گام‌ها، بررسی پیش‌نویس، استودیوی PDF، راهنما
- `components/` — کارگاه شواهد، ویرایشگر دروازه‌ها، اجزای مشترک
- `components/ui/` — کامپوننت‌های VibeFarsi؛ دستکاری نشوند
- `lib/` — API، تایپ‌ها، متادیتای دروازه‌ها، داده‌ی ۵۳ قدم، وضعیت کارگاه

نکته‌های امنیتی: PDF فقط در مرورگر خوانده می‌شود؛ کلید API در `sessionStorage`
می‌ماند؛ وضعیت دروازه‌ها همیشه از پاسخ `/api` خوانده می‌شود.
