# Cloud Inventory Tracker (IT 412 Final Project)

A simple PaaS web application and REST API built with **Node.js**, **Express**, and **MongoDB Atlas**, ready for deployment on **Render**.

## Features & Project Alignment
- **Part 2 (PaaS Deployment):** Express web app handling user input (Category → Item Name dropdowns, quantity capped at `0–10,000`, unit price in PHP `₱`) and business logic (`totalValue = quantity * price` and automatic `stockStatus` classification: `In Stock`, `Low Stock`, `Out of Stock`).
- **Part 3 (Cloud Database):** Mongoose integration with **MongoDB Atlas** via `MONGODB_URI`, persisting items submitted from the UI and rendering them back in the browser.
- **Part 4 (REST API & Status Codes):**
  - `GET /api/health` → `200 OK`
  - `GET /api/items` → `200 OK`
  - `POST /api/items` → `201 Created` (valid payload) / `400 Bad Request` (validation or JSON error)
  - `PUT /api/items/:id` → `200 OK` (updated) / `400 Bad Request` / `404 Not Found`
  - `DELETE /api/items/:id` → `200 OK` (deleted) / `400 Bad Request` / `404 Not Found`

## Local Setup

1. Install dependencies:
   ```sh
   npm install
   ```
   *(In Windows PowerShell if script execution is disabled, run `npm.cmd install`.)*

2. Create a `.env` file in the project root (copy `.env.example`):
   ```env
   PORT=3000
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/inventory_db?retryWrites=true&w=majority
   ```

3. Run automated API tests (uses an in-memory store, no DB required):
   ```sh
   npm test
   ```

4. Start the server locally:
   ```sh
   npm start
   ```
   Then open `http://localhost:3000`.

## Deploying to Render (Part 2)

1. Push this repository to a **public GitHub repository** (ensure `.env` and `node_modules/` remain ignored via `.gitignore`).
2. In **Render**, click **New +** → **Web Service** and connect your GitHub repository.
3. Configure the service:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
4. Under **Environment Variables**, add:
   - `MONGODB_URI` = your MongoDB Atlas connection string
5. Deploy and verify your live `.onrender.com` URL.

## Postman Verification Examples (Part 4)

- **GET** `https://<your-app>.onrender.com/api/items` → Expect **`200 OK`**
- **POST** `https://<your-app>.onrender.com/api/items` (`Content-Type: application/json`)
  - Valid body (`201 Created`):
    ```json
    {
      "name": "Wireless Mouse",
      "category": "Peripherals",
      "quantity": 10,
      "price": 24.99
    }
    ```
  - Invalid body (`400 Bad Request`):
    ```json
    {
      "name": "",
      "quantity": -2,
      "price": "invalid"
    }
    ```
