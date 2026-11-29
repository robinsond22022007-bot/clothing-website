# Clothing Shop — Admin Panel Version

This version lets you add products from `/admin/` without editing product code.

## What you can do

- Add product name
- Add price
- Add category
- Add description
- Upload product image
- Delete products
- View paid orders
- Customer name, phone and address are stored with verified payments
- Razorpay payment flow is included

## Setup

1. Install Node.js.
2. Open a terminal in this folder.
3. Run:

npm install

4. Copy `.env.example` to `.env`.
5. Change:

ADMIN_PASSWORD=your-own-admin-password

6. Add your Razorpay test credentials to `.env`.
7. In `public/app.js`, replace:

REPLACE_WITH_YOUR_RAZORPAY_KEY_ID

with your Razorpay Key ID.

8. Run:

npm start

Open:

http://localhost:3000

Admin panel:

http://localhost:3000/admin/

## Adding a product

You no longer edit JavaScript.

Go to:

/admin/

Login -> Add Product -> fill the form -> choose image -> Add Product.

The product will appear automatically on the main website.

## Important

This is a starter project. For a real production store, add stronger authentication, a proper database, HTTPS, backups, server-side price/cart validation, Razorpay webhooks, inventory, shipping, tax/GST requirements, and proper order-management controls.

Never put the Razorpay secret key in frontend code or commit `.env` to GitHub.

Use Razorpay Test Mode while developing and complete Razorpay's production merchant onboarding before accepting real payments.
