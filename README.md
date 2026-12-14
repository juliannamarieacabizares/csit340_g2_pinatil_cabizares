# CSIT340 Group 2 – CampuDinks

## Pickleball Court Reservation and Rental Management System

## Project Description

CampuDinks is a web-based system designed for pickleball facilities. It allows registered players and guests to check court availability, reserve courts, rent equipment, submit payments, and manage their reservations.

Administrators can manage courts, equipment, operating hours, scheduled closures, reservations, payments, cancellations, refunds, and weekly reports.

The system uses a React Vite frontend, a Spring Boot REST API backend, and a PostgreSQL database hosted on Supabase.

## Tech Stack

### Frontend

- **Framework:** React.js (Vite)
- **Routing:** React Router
- **Languages:** JavaScript (JSX), CSS3

### Backend

- **Framework:** Spring Boot
- **Language:** Java 17 or higher
- **Build Tool:** Maven
- **Architecture:** 4-Tier System (Controller, Service, Repository, Entity)
- **API Standard:** RESTful Web Services

### Database

- **DBMS:** PostgreSQL
- **Database Hosting:** Supabase
- **ORM / Persistence:** Spring Data JPA / Hibernate
- **Testing Database:** Local PostgreSQL

### Testing

- JUnit
- Mockito
- PostgreSQL Integration Testing
- Node.js Test Runner

## System Architecture

The system follows a modular monolith architecture. Its backend runs as a single Spring Boot application, with separate services responsible for different business functions.

The backend follows four layers:

- **Controller:** Receives requests from the frontend.
- **Service:** Handles business rules and system logic.
- **Repository:** Handles database queries and operations.
- **Entity:** Represents database tables and relationships.

Loose coupling is applied by separating responsibilities and reducing unnecessary dependencies between services. Related operations still share database transactions when needed to maintain consistent records.

## Features Implemented

### 1. Authentication and Account Management

- User registration, login, and logout.
- Session-based authentication.
- BCrypt password hashing.
- Email-based password reset using single-use tokens.
- Account information and password updates.
- Role-based access control for `USER` and `ADMIN`.
- Backend protection of restricted API endpoints.

### 2. Court and Schedule Management

- Court information, hourly rates, and availability status.
- Visual court availability schedule.
- Facility opening and closing hours.
- Configurable time slots.
- Scheduled court closures.
- Validation against active reservations before creating closures.

### 3. Reservation Management

- Reservations for registered players and guests.
- Booking duration of one to three consecutive hours.
- Server-side price calculation.
- Double-booking prevention through database locking and overlap validation.
- Automatic expiration of unpaid reservations based on their payment deadline.
- Reservation history and status tracking.
- Guest reservation access through secure access tokens.
- Administrator-managed walk-in reservations.

### 4. Equipment Rental Management

- Equipment catalog, rental fees, stock, and availability status.
- Optional equipment rentals during reservations.
- Equipment stock validation across overlapping reservations.
- Rental fee calculation based on quantity.
- Protection of equipment records with existing booking history.

### 5. Payment Management

- GCash reference number submission.
- Manual payment verification by administrators.
- Duplicate payment reference prevention.
- Payment confirmation and rejection.
- Cash payment recording for walk-in reservations.
- Separate booking and payment statuses.
- Payment history and refund tracking.

### 6. Cancellation and Refund Management

- Cancellation requests from registered players and guests.
- Cancellation deadline and refund policy validation.
- Administrator approval or rejection of cancellation requests.
- Administrator-initiated reservation cancellations.
- Refund calculation based on verified payments.
- Manual recording of completed refunds.
- Refund history, completion timestamps, and administrator accountability.

### 7. Weekly Reporting

- Weekly reservation summaries.
- Reservation counts by status.
- GCash and cash payment summaries.
- Gross collections and completed refunds.
- Net revenue calculation.
- Outstanding refund amounts.

Reports are generated using existing database records rather than a separate reports table.

## Business Rules

| Rule | Implementation |
|---|---|
| Booking duration | 1–3 consecutive hours |
| Initial payment deadline | 30 minutes |
| Rejected payment | Another 30 minutes to retry |
| Submitted payment | Expiration timer stops while awaiting verification |
| Customer cancellation | Subject to the 24-hour cancellation cutoff |
| Equipment rental | Optional |
| Equipment rental fee | Per item, per booking |
| Online payment | GCash with manual verification |
| Cash payment | Recorded by an administrator |
| Refund processing | Manually returned and recorded |
| Price calculation | Performed by the backend |
| Time zone | Asia/Manila |

Booking expiration is calculated using the booking status and payment deadline. Expired reservations no longer block court or equipment availability.

## Frontend Routes

| Path | Access |
|---|---|
| `/` | Public |
| `/about` | Public |
| `/schedule` | Public |
| `/booking` | Registered players and guests |
| `/payment/:bookingId` | Booking owner or authorized guest |
| `/find-booking` | Public guest booking retrieval |
| `/login`, `/register` | Logged-out users only |
| `/forgot-password`, `/reset-password` | Public |
| `/my-bookings` | Logged-in users |
| `/profile` | Logged-in users |
| `/admin` | Administrators only |
| `/admin/courts` | Administrators only |
| `/admin/equipment` | Administrators only |
| `/admin/bookings` | Administrators only |
| `/admin/reports` | Administrators only |
| `/admin/profile` | Administrators only |

## API Endpoints

### Authentication and Account Management

| Method | Endpoint |
|---|---|
| POST | `/api/users/register` |
| POST | `/api/auth/login` |
| POST | `/api/auth/logout` |
| GET | `/api/auth/me` |
| POST | `/api/auth/password-reset/request` |
| POST | `/api/auth/password-reset/complete` |
| PUT | `/api/users/profile` |
| PUT | `/api/users/password` |

### Court Availability and Player Reservations

| Method | Endpoint |
|---|---|
| GET | `/api/player/courts` |
| GET | `/api/player/schedule-all` |
| GET | `/api/player/booking-options` |
| POST | `/api/player/bookings` |
| GET | `/api/player/bookings/{bookingId}` |
| POST | `/api/player/bookings/{bookingId}/payment` |
| GET | `/api/bookings/my-bookings` |
| GET | `/api/bookings/my-cancellations` |
| POST | `/api/bookings/{bookingId}/cancellation` |

Court listings and the availability schedule are publicly accessible. Registered player reservation operations require authentication.

### Guest Reservations

| Method | Endpoint |
|---|---|
| GET | `/api/guest/bookings/options` |
| POST | `/api/guest/bookings` |
| GET | `/api/guest/bookings/{bookingId}` |
| POST | `/api/guest/bookings/{bookingId}/payment` |
| GET | `/api/guest/bookings/{bookingId}/cancellation` |
| POST | `/api/guest/bookings/{bookingId}/cancellation` |

Guest reservation details, payments, and cancellation operations require a valid booking access token.

### Administrator Management

| Method | Endpoint |
|---|---|
| GET, POST | `/api/admin/courts` |
| GET, PUT | `/api/admin/courts/{id}` |
| PATCH | `/api/admin/courts/{id}/status` |
| GET, POST | `/api/admin/equipment` |
| GET, PUT, DELETE | `/api/admin/equipment/{id}` |
| PATCH | `/api/admin/equipment/{id}/status` |
| GET, POST | `/api/admin/facility-hours` |
| PUT | `/api/admin/facility-hours/{id}` |
| GET, POST | `/api/admin/time-slots` |
| GET, PUT | `/api/admin/time-slots/{id}` |
| PATCH | `/api/admin/time-slots/{id}/status` |
| GET, POST | `/api/admin/court-closures` |
| PUT, DELETE | `/api/admin/court-closures/{id}` |
| GET | `/api/admin/bookings` |
| POST | `/api/admin/bookings/walk-in` |
| POST | `/api/admin/bookings/{id}/cash` |

### Administrator Payments, Cancellations and Reports

| Method | Endpoint |
|---|---|
| GET | `/api/admin/payments/pending` |
| PUT | `/api/admin/payments/{paymentId}/confirm` |
| PUT | `/api/admin/payments/{paymentId}/reject` |
| GET | `/api/admin/payments/refunds` |
| GET | `/api/admin/payments/refunds/history` |
| PUT | `/api/admin/payments/{paymentId}/refund` |
| GET | `/api/admin/cancellations` |
| GET | `/api/admin/cancellations/pending` |
| PUT | `/api/admin/cancellations/{cancellationId}/approve` |
| PUT | `/api/admin/cancellations/{cancellationId}/reject` |
| POST | `/api/admin/cancellations/booking/{bookingId}` |
| GET | `/api/admin/reports/weekly` |

All `/api/admin/**` endpoints require an authenticated administrator account.

## Database Entities

| Entity | Purpose |
|---|---|
| User | Stores registered user and administrator accounts. |
| Court | Stores court information and hourly rates. |
| CourtClosure | Stores scheduled court closures. |
| Equipment | Stores equipment information, rental fees, and stock. |
| Booking | Stores registered, guest, and walk-in reservations. |
| BookingEquipment | Stores equipment rented in each reservation. |
| Payment | Stores payment attempts, verification, and refund records. |
| BookingCancellation | Stores cancellation requests and refund amounts. |
| CancellationPolicy | Stores cancellation and refund rules. |
| FacilityHours | Stores facility operating hours. |
| TimeSlot | Stores reservation time intervals. |
| PasswordResetToken | Stores password reset token information. |
| Item | Retained entity from the initial authentication and CRUD implementation. |

## Security and Data Integrity

- Passwords are protected using BCrypt hashing.
- Authentication uses HTTP-only session cookies.
- Restricted endpoints require an authenticated session.
- Administrator endpoints require the `ADMIN` role.
- Booking ownership and guest access tokens are validated before restricted reservation operations.
- Prices and rental availability are validated on the backend.
- Database transactions prevent incomplete reservation and payment operations.
- Database locking helps prevent conflicting reservations, duplicate payment references, and repeated refund completion.
- Database credentials and other secrets must not be committed to GitHub.

## Getting Started & Setup

### Requirements

- JDK 17 or higher
- IntelliJ IDEA or another Java-compatible IDE
- Maven
- Node.js 20.19+ or 22.12+
- npm
- Access to a configured PostgreSQL database
- Supabase project access for the shared database

### 1. Clone the Repository

```bash
git clone https://github.com/juliannamarieacabizares/csit340_g2_pinatil_cabizares.git

cd csit340_g2_pinatil_cabizares
```

The finalized Version 2 implementation is available under the `v2.0.0` Git tag.

```bash
git checkout v2.0.0
```

### 2. Database Setup

The application uses PostgreSQL hosted on Supabase.

1. Obtain the database connection details from the project administrator.
2. Make sure the database contains the required Version 2 schema.
3. Configure the database connection in `src/main/resources/application.properties` using the appropriate credentials or environment variables.
4. Keep Hibernate schema validation enabled:

```properties
spring.jpa.hibernate.ddl-auto=validate
```

Do not change this setting to `update`, `create`, or `create-drop` when connected to the shared database.

Database changes are managed through controlled SQL migrations located in the `migration/` directory.

The migration files are incremental changes and are not a complete initial production database schema. Do not rerun migrations that have already been applied.

### 3. Backend Setup

1. Open the project in IntelliJ IDEA.
2. Allow Maven to download the required dependencies.
3. Configure the PostgreSQL connection.
4. Configure the following environment variables when email-based password reset is required:

   - `MAIL_HOST`
   - `MAIL_PORT`
   - `MAIL_USERNAME`
   - `MAIL_PASSWORD`
   - `MAIL_FROM`
   - `FRONTEND_URL`

5. Configure secure cookies appropriately for the environment. Use `COOKIE_SECURE=true` when running over HTTPS.
6. Open and run:

```text
src/main/java/com/cituccs/sims/AppApplication.java
```

The backend runs on:

```text
http://localhost:8080
```

### 4. Frontend Setup

Open a terminal in the project root and install the dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

If the backend uses a different address, create or configure a `.env` file in the project root:

```env
VITE_API_URL=http://localhost:8080
```

Do not include `/api` at the end of the URL.

Restart the frontend development server after changing environment variables.

### 5. Administrator Account Setup

New accounts receive the `USER` role by default.

An authorized database administrator can assign the `ADMIN` role to an existing account using the Supabase SQL Editor:

```sql
UPDATE public.users
SET role = 'ADMIN'
WHERE email = 'your@email.com';
```

Log out and log in again to access the administrator interface.

## System Testing

The system was tested using automated unit tests, security tests, database integration tests, concurrency tests, and manual functional checks.

### Backend Testing

The backend tests cover:

- Reservation price calculation.
- Court availability and booking conflicts.
- Equipment stock validation.
- Booking expiration.
- Payment verification and duplicate reference prevention.
- Cancellation and refund processing.
- Authentication and access control.
- Module independence.
- Weekly reporting.
- Simultaneous database transactions.

A separate local PostgreSQL database is used for database integration testing to avoid affecting the shared Supabase database.

The local database setup script is located at:

```text
integration-test/setup-local.sql
```

Integration tests require the dedicated local test database and the `CAMPUDINKS_TEST_PASSWORD` environment variable.

Backend tests can be executed through IntelliJ IDEA or Maven:

```bash
mvn test
```

### Frontend Testing

Run the frontend automated tests:

```bash
node --test frontend-tests/*.test.mjs
```

Verify the production build:

```bash
npm run build
```

Check dependency vulnerabilities:

```bash
npm audit
```

### Final Testing Results

| Test Category | Result |
|---|---|
| Backend unit tests | 92 passed |
| PostgreSQL integration tests | 8 passed |
| Frontend automated tests | 10 passed |
| Total automated tests | 110 passed |
| Frontend production build | Successful |
| npm dependency audit | 0 vulnerabilities reported |

These results represent the final regression testing completed for Version 2. They do not guarantee the absence of all possible security or performance issues.

## Project Structure

```text
csit340_g2_pinatil_cabizares/
├── src/
│   ├── main/
│   │   ├── java/com/cituccs/sims/
│   │   │   ├── config/
│   │   │   ├── controller/
│   │   │   ├── entity/
│   │   │   ├── policy/
│   │   │   ├── repository/
│   │   │   ├── service/
│   │   │   ├── web/
│   │   │   └── AppApplication.java
│   │   └── resources/
│   ├── test/
│   │   ├── java/
│   │   └── resources/
│   ├── components/
│   ├── context/
│   ├── hooks/
│   ├── pages/
│   ├── apiClient.js
│   ├── authApi.js
│   ├── playerApi.js
│   ├── adminApi.js
│   ├── reportApi.js
│   ├── itemApi.js
│   └── App.jsx
├── frontend-tests/
├── integration-test/
├── migration/
├── pom.xml
├── package.json
└── README.md
```

### Backend Folder Responsibilities

| Folder | Responsibility |
|---|---|
| config | Authentication, authorization, and application configuration |
| controller | REST API endpoints |
| entity | Database entities and relationships |
| policy | Shared booking expiration rules |
| repository | Database queries and operations |
| service | Business logic |
| web | Request and response models |

### Frontend API Responsibilities

| File | Responsibility |
|---|---|
| apiClient.js | Shared HTTP request handling |
| authApi.js | Authentication and account management |
| playerApi.js | Player and guest reservation operations |
| adminApi.js | Administrator management operations |
| reportApi.js | Weekly reporting |
| itemApi.js | Legacy item operations |

## Development Approach

The project followed an incremental and collaborative development approach.

Both group members contributed to frontend and backend development. Instead of assigning fixed modules to each member, the team took turns implementing features, improving existing functions, fixing issues, and testing the system.

Loose coupling was applied to reduce unnecessary dependencies between system components. Incremental development allowed the team to adapt to changing requirements and complete the project within the available time.

## Project Status

- **Project:** CampuDinks
- **Course:** CSIT340
- **Group:** Group 2
- **Version:** 2.0.0
- **Status:** Implementation and final regression testing completed
- **Main Branch:** `main`
- **Version Tag:** `v2.0.0`

## Repository

[CampuDinks GitHub Repository](https://github.com/juliannamarieacabizares/csit340_g2_pinatil_cabizares)

[Finalized Version 2 Source Code](https://github.com/juliannamarieacabizares/csit340_g2_pinatil_cabizares/tree/v2.0.0)
