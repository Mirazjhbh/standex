# Standex Ltd ওয়েবসাইট

## চালানোর নিয়ম (Node.js 18+)
1. `.env.example` কপি করে `.env` নাম দিন এবং `ADMIN_KEY`-তে একটি লম্বা গোপন পাসওয়ার্ড দিন।
2. `node server.js`
3. সাইট: http://localhost:3000, অ্যাডমিন: http://localhost:3000/admin

## API
অ্যাডমিন অনুরোধে হেডার দিন: `Authorization: Bearer <ADMIN_KEY>`

| Method | Path | অ্যাডমিন |
|---|---|---|
| GET | /api/content | না |
| POST | /api/messages `{name,contact,message}` | না |
| GET, DELETE /:id | /api/messages | হ্যাঁ |
| POST, PUT /:id, DELETE /:id | /api/products, /api/posts, /api/gallery `{title,text,image}` | হ্যাঁ |
| PUT | /api/company | হ্যাঁ |
| POST | /api/upload `{type,data(base64)}` | হ্যাঁ |
| POST | /api/sync | হ্যাঁ |

## ফেসবুক সিঙ্ক
`.env`-এ `FB_PAGE_ID` ও Page Access Token (`FB_TOKEN`) দিন। প্রতিবার সর্বশেষ ৫০টি পোস্ট ও ৫০টি ছবি পর্যন্ত আনা হয়। টোকেন কাউকে পাঠাবেন না।

## অনলাইনে তোলা
স্থায়ী ডিস্কসহ Node হোস্টিং (যেমন VPS) ব্যবহার করুন এবং HTTPS চালু করুন। `data/` ও `public/uploads/` ব্যাকআপ রাখুন।
