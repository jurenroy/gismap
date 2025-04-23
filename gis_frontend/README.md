# DENR-MGB GIS Web Application

A Geographic Information System (GIS) for the Mines and Geosciences Bureau (MGB), built with React, Vite, and Django REST Framework. This platform allows users to browse, preview, and purchase map templates, with robust authentication for guests, staff, and admin users.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [Environment Variables](#environment-variables)
- [Usage](#usage)
- [Authentication & User Roles](#authentication--user-roles)
- [Development Scripts](#development-scripts)
- [Special Notes](#special-notes)
- [Contributing](#contributing)
- [License](#license)

---

## Features

- **Map Template Marketplace:** Browse, preview, and purchase GIS map templates.
- **Cart & Checkout:** Add templates to cart, manage quantities, and process orders.
- **Role-Based Authentication:** Separate login and dashboards for guests, staff, and admins.
- **Admin/Staff Management:** Register staff, manage templates, view and process orders.
- **File Uploads:** Staff can upload new map templates (with file and image).
- **Downloadable Formats:** Download shapefiles in various formats.
- **Responsive UI:** Modern, mobile-friendly design with Tailwind CSS.
- **Notifications:** Toast notifications for user feedback.
- **Secure API:** JWT-based authentication with token refresh.

---

## Tech Stack

**Frontend:**
- React 18 + Vite
- React Router DOM
- Tailwind CSS
- Axios
- Leaflet & React-Leaflet (for mapping)
- Chart.js & react-chartjs-2 (data visualization)
- Other: react-icons, react-toastify, jszip, html2canvas, etc.

**Backend:**
- Django 4.x
- Django REST Framework
- SimpleJWT (JWT Auth)
- Djoser (user management)
- GeoDjango, django-leaflet, django-geojson
- PostGIS, Shapely, GeoPandas, Fiona, etc.

---

## Project Structure

```
gis_frontend/
  ├── public/
  ├── src/
  │   ├── assets/              # Static images and assets
  │   ├── components/          # Reusable React components
  │   ├── context/             # React context providers (Cart, Permissions, MapTemplate)
  │   ├── data/                # Static data files
  │   ├── pages/               # Page-level React components (Guest, Staff, Admin, Auth, etc.)
  │   ├── services/            # API service modules
  │   ├── waitingPages/        # Activation and pending state pages
  │   ├── App.jsx              # Main app entry
  │   ├── main.jsx             # Vite entry
  │   ├── router.jsx           # Route definitions
  │   ├── api.js               # Axios API setup
  │   ├── constants.js         # Constants (tokens, base URLs)
  │   └── index.css            # Global styles
  ├── .env                     # Environment variables
  ├── package.json
  ├── tailwind.config.js
  ├── vite.config.js
  └── README.md

gis_backend/
  ├── api/
  ├── gis/
  ├── gis_backend/
  ├── map_templates/
  ├── manage.py
  ├── requirements.txt
  └── ... (other Django app folders)
```

---

## Setup & Installation

### Prerequisites

- Node.js (18+ recommended)
- Python 3.8+
- PostgreSQL with PostGIS extension (for backend)
- GDAL/OGR (for geospatial operations)

### Frontend

```bash
cd gis_frontend
npm install
npm run dev
```

### Backend

```bash
cd gis_backend
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

---

## Environment Variables

Create a `.env` file in `gis_frontend/`:

```
VITE_API_URL=http://127.0.0.1:8000
```

Adjust as needed for your deployment.

---

## Usage

- Visit `http://localhost:5173` (or Vite's output) to access the frontend.
- Guests can browse and add map templates to cart.
- Register/login as a user to access more features.
- Staff and Admin users have separate login portals and dashboards.
- Admin and staff can manage templates and orders.

---

## Authentication & User Roles

- **Admin/Superuser:** Uses Django's built-in `User` model. Login via `/auth/jwt/create/`.
- **Staff:** Uses a custom Staff model. Login via `/staff/login/`.
- **Frontend:** Stores tokens and user info in localStorage. Supports both user types for protected routes.
- **Token Storage:** `ACCESS_TOKEN`, `REFRESH_TOKEN` (user); `adminAccessToken`, `adminRefreshToken` (admin).

---

## API Documentation

### Authentication Endpoints

#### Admin/Superuser Login
```http
POST /auth/jwt/create/
Content-Type: application/json

{
    "username": "admin",
    "password": "password",
    "is_admin_login": true
}

Response:
{
    "access": "jwt_access_token",
    "refresh": "jwt_refresh_token"
}
```

#### Staff Login
```http
POST /staff/login/
Content-Type: application/json

{
    "email": "staff@example.com",
    "password": "password"
}

Response:
{
    "access_token": "jwt_token",
    "user": {
        "id": 1,
        "email": "staff@example.com",
        "name": "Staff Name"
    }
}
```

### Map Template Endpoints

#### List Templates
```http
GET /api/templates/
Authorization: Bearer <token>

Response:
{
    "count": 10,
    "next": "url",
    "previous": null,
    "results": [{
        "id": 1,
        "title": "Template Name",
        "description": "Description",
        "price": "100.00",
        "preview_url": "url",
        "file_format": "shp"
    }]
}
```

#### Purchase Template
```http
POST /api/orders/
Authorization: Bearer <token>
Content-Type: application/json

{
    "template_ids": [1, 2],
    "payment_receipt": "base64_image"
}

Response:
{
    "order_id": "ORD-2025-001",
    "status": "pending",
    "total_amount": "200.00"
}
```

---

## Troubleshooting Guide

### Authentication Issues

#### Invalid Token Error
```javascript
Problem: "Invalid token" or "Token has expired"
Solution:
1. Check token expiration (default: 60 minutes)
2. Use refresh token endpoint to get new access token
3. Clear local storage and re-login if refresh fails
```

#### CORS Errors
```javascript
Problem: "Access-Control-Allow-Origin" error
Solution:
1. Verify VITE_API_URL matches backend domain
2. Check backend CORS_ORIGIN_WHITELIST
3. Ensure proper protocol (http/https) match
```

### Map Template Issues

#### Template Upload Fails
```bash
Problem: Upload fails with 400/500 error
Checklist:
1. File size < VITE_MAX_UPLOAD_SIZE
2. File format in VITE_SUPPORTED_FORMATS
3. Valid metadata (title, description, etc.)
4. Valid authentication token
```

#### Preview Not Loading
```javascript
Problem: Map preview shows error or blank
Solution:
1. Check browser console for specific errors
2. Verify preview_url is accessible
3. Check Leaflet map container size
4. Ensure required map layers are loaded
```

### Order Processing

#### Payment Verification
```bash
Problem: Payment status stuck on "pending"
Checklist:
1. Valid receipt image uploaded
2. Correct order ID reference
3. Staff user has verification permissions
4. Backend processing queue is running
```

#### Download Issues
```javascript
Problem: Template download fails
Solution:
1. Verify order status is "completed"
2. Check file exists on storage
3. Ensure valid download URL
4. Check user has active session
```

---

## Development Scripts

| Script         | Description                  |
| -------------- | --------------------------- |
| `npm run dev`  | Start Vite dev server       |
| `npm run build`| Build for production        |
| `npm run lint` | Run ESLint                  |
| `npm run preview` | Preview production build |

---

## Special Notes

- **Price Formatting:** All price values are explicitly converted from strings to numbers using `Number()` before applying `.toLocaleString()` for comma formatting. This applies throughout the grid view, cart, and checkout totals.
- **API URLs:** Configurable via `.env` file.
- **Geospatial Data:** Supports KML, KMZ, GPX, and Shapefile uploads/downloads.

---

## Contributing

Pull requests are welcome! Please open issues or discuss major changes before submitting.

---

## License

[MIT License](LICENSE) (or specify your license here)

---

## Screenshots & Demo

> _Add screenshots or a link to a live demo here to showcase your application._

![Screenshot Placeholder](https://via.placeholder.com/900x400?text=App+Screenshot)

---


---

## Contact & Support

- For issues, please open a GitHub issue or contact the maintainer.
- Project maintainer: _Your Name / Team_ (<your.email@domain.com>)

---

## Acknowledgments

- DENR-MGB for project requirements and support
- [React](https://react.dev/), [Vite](https://vitejs.dev/), [Django](https://www.djangoproject.com/), [Leaflet](https://leafletjs.com/)
- All open-source contributors and library authors

