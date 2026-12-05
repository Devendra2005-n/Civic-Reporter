# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.



- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
CIVIC REPORTER – AI-Driven Smart Civic Issue Reporting and Municipal Governance
Project Title: Intelligent Edge-to-Cloud Framework for Tamper-Proof Geotagged Civic Issue Reporting, Multi-Modal AI Severity Triage, and Automated Municipal SLA Tracking.

Category: Artificial Intelligence, Full-Stack Web Development, Smart Cities and Digital Governance.

Below is a detailed project description of Civic Reporter, covering its introduction, objectives, technologies, architecture, modules, working process, AI integration, advantages, limitations, future scope and conclusion. It is written in simple but professional English, suitable for your college project report, documentation and presentation.
1. Introduction
Civic Reporter is an AI-powered web-based civic issue reporting and management platform designed to improve communication between citizens and municipal authorities. In our everyday lives, we come across several public infrastructure and environmental problems, such as damaged roads, potholes, overflowing garbage bins, broken streetlights, water leakage, drainage blockages and other public service issues. These problems directly affect people's daily activities, public safety, environmental cleanliness and the overall development of cities. However, reporting these problems to the appropriate government departments is often a difficult and time-consuming process. In many situations, citizens do not know where to submit complaints, which department is responsible for solving a particular issue or how to track the progress of their complaints. Traditional complaint management systems often depend on manual reporting, telephone calls, physical visits to municipal offices and lengthy paperwork. These methods can create communication gaps, delays, duplicate complaints and a lack of transparency between citizens and government authorities.

To overcome these challenges, Civic Reporter introduces a centralized digital platform that allows citizens to report civic problems directly through a user-friendly web application. The platform uses Artificial Intelligence, geolocation technology, image processing, database management and automated complaint tracking to make the entire reporting process more efficient, transparent and organized. Instead of manually describing every detail of a problem, users can upload a photograph of the affected location, provide a short description and submit the complaint through the application. The system can then analyze the uploaded image using an AI-powered image recognition model to identify the possible category of the civic issue. For example, if a user uploads an image of a damaged road, the AI system can identify it as a pothole-related issue. Similarly, images containing garbage accumulation, broken streetlights or water leakage can be classified into their respective categories, depending on the model's trained capabilities.

One of the most important features of Civic Reporter is its geolocation-based reporting mechanism. When a citizen submits a complaint, the platform can capture or request the geographical coordinates of the reported location. These coordinates help authorities understand exactly where the problem exists and reduce confusion regarding the complaint location. The application can display reported problems on an interactive map, allowing citizens and administrators to visualize civic issues across different areas. This geographical representation makes it easier to identify locations with repeated problems and understand the distribution of civic complaints within a particular region.

Another important feature is AI-based severity classification. Every civic issue does not have the same level of urgency. For example, a minor garbage accumulation problem may require regular maintenance, whereas a large pothole on a busy road may create a serious safety risk. Civic Reporter aims to use AI-based analysis to classify reported issues according to their severity and help authorities prioritize complaints. The classification process can consider image information, issue categories, textual descriptions and other available reporting details. Based on the resulting classification, complaints can be organized into priority levels such as Low, Medium, High and Critical.

The system also provides a dedicated administrative dashboard through which municipal administrators can monitor submitted complaints, review AI-generated classifications, assign complaints to appropriate departments and update their progress. Each complaint can move through different stages, such as Submitted, Under Review, Assigned, In Progress and Resolved. This structured workflow helps maintain a clear record of every complaint and makes the complaint-handling process more transparent.

Civic Reporter also introduces community participation through features such as complaint upvoting and community engagement. If multiple citizens experience the same problem in a particular location, they can support an existing complaint instead of creating unnecessary duplicate reports. The system can use these interactions to understand which problems affect more people and require additional attention. A Community Hero feature can also recognize citizens who actively participate in identifying and reporting public issues, encouraging responsible citizenship and community involvement.

The main purpose of Civic Reporter is not simply to create another complaint registration website. Its broader objective is to establish an intelligent digital communication system between citizens and municipal authorities. By combining AI-based analysis, geotagged reporting, interactive visualization, department-wise complaint management and automated tracking, the platform aims to transform traditional civic grievance reporting into a more organized, technology-driven and citizen-friendly process.
2. Problem Statement
Traditional civic complaint management systems face several challenges that reduce their effectiveness. Citizens frequently experience difficulties while reporting public infrastructure problems because existing reporting methods may not provide a simple and centralized platform. In many cases, complaints are submitted through different channels, making it difficult to maintain a unified record.

The major problems identified are:
1. Lack of a centralized platform for reporting civic issues.
2. Difficulty in identifying the appropriate municipal department.
3. Manual complaint categorization and verification.
4. Delays in responding to high-priority problems.
5. Lack of accurate geographical information.
6. Repeated and duplicate complaints about the same issue.
7. Limited transparency regarding complaint progress.
8. Difficulty in monitoring municipal performance.
9. Lack of proper communication between citizens and authorities.
10. Absence of an intelligent system for analyzing and prioritizing complaints.
Civic Reporter attempts to address these problems by introducing an AI-assisted and geolocation-enabled complaint management platform.
3. Objectives of the Project
The primary objective of Civic Reporter is to develop an intelligent and centralized civic issue reporting system that improves communication, transparency and complaint management.

The major objectives include:
- To provide citizens with an easy-to-use platform for reporting public infrastructure and environmental problems.
- To integrate AI-based image classification for identifying different types of civic issues.
- To implement geolocation-based complaint registration.
- To classify complaints according to their severity and urgency.
- To reduce duplicate complaints through community participation and similarity detection.
- To provide an interactive map for visualizing reported civic issues.
- To create an administrative dashboard for monitoring and managing complaints.
- To organize complaints according to their responsible municipal departments.
- To provide real-time or near-real-time complaint status updates.
- To maintain a centralized database of reported issues.
- To improve accountability through structured complaint tracking.
- To encourage citizens to participate in maintaining their surroundings.
4. Overview of the Proposed System
Civic Reporter follows a citizen-to-authority digital communication model. The system consists of two major user categories: citizens and administrators.

Citizens use the application to register, log in, submit complaints, upload photographs, provide descriptions and view the status of their complaints. They can also explore existing complaints, support problems reported by other citizens and monitor issues in their local areas.

Administrators use a separate dashboard to manage complaints, review uploaded evidence, verify AI-generated predictions, assign issues to appropriate departments and update complaint statuses.

The application connects these two user categories through a centralized backend system. The backend receives user requests, processes complaint information, communicates with AI services, stores records in the database and provides the required information to the frontend.

The overall workflow can be represented as:

Citizen → Complaint Submission → Image and Text Analysis → Geolocation Verification → AI Classification → Department Assignment → Administrative Review → Issue Resolution → Status Update.

This workflow creates a structured process through which civic problems can be reported, analyzed, monitored and resolved.
5. Technology Stack
Civic Reporter uses modern web development technologies to create a scalable, responsive and maintainable application.
Technology	Purpose
React.js	Frontend user interface
JavaScript	Application logic
HTML5	Webpage structure
CSS3	Styling and responsive layouts
Node.js	Backend runtime
Express.js	REST API development
MongoDB	Database management
Mongoose	Database modeling and validation
Gemini API	AI-assisted analysis
Image Classification Model	Civic issue recognition
Geolocation API	Capturing geographical coordinates
Interactive Maps	Visualizing reported issues
JWT	Authentication and authorization
Firebase	Supporting authentication services
Git and GitHub	Version control and collaboration
Vercel	Frontend deployment
Each technology plays an important role in connecting the frontend, backend, database and AI components.
6. Frontend Development
The frontend is the visual part of Civic Reporter with which users directly interact. It is developed using React.js, JavaScript, HTML and CSS.

The main objective of frontend development is to provide a clean, simple, responsive and accessible user experience. Since the application is designed for citizens with different levels of technical knowledge, the interface should be easy to understand and navigate.

The frontend includes several important pages and components.

Home Page: The home page introduces the Civic Reporter platform and explains its main purpose. It provides navigation to the login page, registration page and complaint reporting section.

Login Page: Registered users can access their accounts using their authentication credentials.

Registration Page: New users can create accounts by providing the required information.

Citizen Dashboard: This page provides access to complaint registration, previously submitted complaints, complaint statistics and status information.

Report Issue Page: Citizens can upload photographs, enter descriptions, select or confirm issue locations and submit complaints.

Complaint Details Page: Users can view detailed information about individual complaints, including their categories, locations, descriptions and current statuses.

Interactive Map Page: This page displays civic complaints geographically and allows users to understand which areas are experiencing particular problems.

Community Section: Citizens can explore existing complaints and support issues reported by other users.

Administrator Dashboard: Administrators can manage complaints, view statistics, monitor issue categories and update complaint statuses.

The frontend communicates with the backend through REST APIs. Whenever a user submits a complaint, the frontend sends the required information to the backend, which processes the request and returns an appropriate response.
7. Backend Development
The backend is responsible for handling the internal operations of the Civic Reporter platform. It is developed using Node.js and Express.js.

The backend acts as a communication bridge between the frontend, database and AI services.

Its major responsibilities include:
- Managing user registration and login.
- Validating incoming requests.
- Handling complaint submissions.
- Processing image and text information.
- Communicating with AI services.
- Storing complaint records.
- Managing geographical coordinates.
- Handling complaint status updates.
- Managing administrator permissions.
- Retrieving complaint statistics.
- Supporting community interactions.
The backend follows a modular architecture in which different functionalities are separated into routes, controllers, models, middleware and configuration files.

For example, a complaint-related API can receive a request containing the complaint description, image reference, issue category and geographical coordinates. The backend validates the request, processes the required information and stores the complaint in MongoDB.

This separation of responsibilities makes the application easier to maintain, debug and extend.
8. Database Management
MongoDB is used as the primary database for storing application information. It is a NoSQL document-oriented database that stores information in flexible JSON-like documents.

Civic Reporter requires multiple types of information, including user profiles, complaint records, image references, geographical coordinates, AI analysis results and complaint status history.

The database can be organized into different collections.

Users Collection

Stores information about registered citizens and administrators.

Example fields:
- User ID
- Full Name
- Email Address
- Password Hash
- User Role
- Account Creation Date
Complaints Collection

Stores all submitted civic complaints.

Example fields:
- Complaint ID
- User ID
- Complaint Title
- Description
- Issue Category
- Image URL
- Latitude
- Longitude
- AI Severity
- Complaint Status
- Assigned Department
- Created Date
- Updated Date
Community Collection

Stores interactions between citizens and reported complaints.

Example fields:
- Interaction ID
- User ID
- Complaint ID
- Upvote Status
- Interaction Date
Department Collection

Stores information about the departments responsible for managing different types of civic problems.

Example departments include:
- Road Maintenance Department
- Sanitation Department
- Water Supply Department
- Electrical Department
- Drainage Department
The database structure helps maintain organized records and supports efficient information retrieval.
9. Artificial Intelligence Integration
Artificial Intelligence is one of the most important components of Civic Reporter. It helps automate certain complaint analysis tasks that would otherwise require manual inspection.

The platform aims to integrate AI into the complaint reporting workflow so that submitted information can be analyzed before reaching the administrative dashboard.

The AI system can perform several tasks.

Image Classification

The image classification component analyzes uploaded photographs to identify possible civic issue categories.

For example:
- A damaged road photograph may be classified as a pothole.
- An overflowing garbage bin may be classified as a waste management issue.
- A damaged streetlight may be classified as an electrical maintenance issue.
- Visible water leakage may be classified as a water supply issue.
The classification model learns visual patterns from training images. During training, the model processes images, extracts important visual features and adjusts its internal parameters to improve prediction accuracy.

A trained model can then receive a new photograph and generate a predicted class.

Text Analysis

The system can also analyze the textual description provided by citizens.

For example, if a user writes, "There is a large pothole near the main road and vehicles are having difficulty passing through," an AI language model can extract useful information about the issue.

This information can help identify the complaint category, understand the reported problem and generate a structured summary.

Severity Analysis

The AI system can assist in determining the urgency of a complaint.

For example, the system may consider:
- Type of civic issue.
- Description of the problem.
- Visible damage in the photograph.
- Reported location.
- Community support.
- Potential public safety impact.
Based on the available information, the system can suggest a severity level.

However, AI-generated severity should be treated as decision support rather than an unquestionable final decision. Administrators should be able to review and correct classifications.

Duplicate Complaint Detection

Another useful AI-assisted feature is identifying similar complaints.

For example, if several citizens submit complaints about the same pothole, the system can compare their descriptions, geographical coordinates and other available information.

A similarity detection mechanism can identify potentially related complaints and recommend linking them together.

This reduces unnecessary duplicate records and helps administrators understand the actual scale of a problem.
10. Geolocation-Based Complaint Reporting
Geolocation is an important feature that helps identify the exact geographical area associated with a civic issue.

Traditional complaint systems frequently depend on manually entered addresses. These descriptions may be incomplete or confusing, especially when a problem occurs on a road, near a public building or in an unfamiliar area.

Civic Reporter aims to simplify this process by integrating browser-based geolocation services.

When users submit complaints, the application can request permission to access their location. If permission is granted, the browser can provide geographical coordinates consisting of latitude and longitude.

For example:
- Latitude: 16.7050
- Longitude: 74.2433
These coordinates can be associated with the complaint record and displayed on an interactive map.

Users should also have an option to select or correct the reported location manually because the device's current location may not always match the actual location of the problem.

The geographical information helps administrators identify the affected area, compare nearby complaints and organize maintenance activities.
11. Interactive Map Visualization
The interactive map provides a geographical representation of reported civic problems.

Instead of viewing complaints only as text records, administrators and citizens can explore issues through map markers.

Each marker represents a complaint at its corresponding geographical location.

Different categories can be represented using different marker styles or colors.

For example:
- Road issues.
- Garbage-related problems.
- Water leakage.
- Electrical problems.
- Drainage issues.
When users select a map marker, the application can display information such as the complaint title, category, description, image and current status.

The map can also support filtering by issue category, severity, status and geographical area.

This feature provides a better understanding of the distribution of civic problems across a city or locality.

It can also help administrators identify areas that repeatedly experience similar issues.
12. Complaint Management System
The complaint management module is responsible for organizing the complete lifecycle of a reported civic problem.

When a citizen submits a complaint, the system generates a unique complaint record.

The complaint can then pass through different stages.

Submitted: The complaint has been successfully registered in the system.

Under Review: The complaint is being examined by the administrator.

Assigned: The complaint has been allocated to the appropriate municipal department.

In Progress: The responsible department has started working on the reported issue.

Resolved: The issue has been marked as resolved after the required work.

Rejected: The complaint has been rejected following administrative review, with an appropriate reason.

The system maintains complaint status information so that users can understand the progress of their submissions.

A structured status workflow improves transparency and creates a record of administrative actions.
13. Department-Wise Complaint Classification
Different civic problems require attention from different municipal departments.

For example, a pothole should generally be handled by a road maintenance department, whereas a garbage accumulation complaint should be directed to the sanitation department.

Civic Reporter aims to automate the initial department identification process through issue classification.

A possible mapping system is:
Issue Category	Responsible Department
Potholes	Road Maintenance
Garbage	Sanitation
Water Leakage	Water Supply
Broken Streetlights	Electrical
Drainage Blockage	Drainage
Public Park Issues	Garden Department
The system can suggest the appropriate department based on the AI-predicted complaint category.

Administrators can review the suggested department before final assignment.

This approach helps reduce the manual effort involved in sorting and distributing complaints.
14. Administrator Dashboard
The administrator dashboard provides a centralized interface for managing the complete complaint system.

It displays important statistics and allows authorized administrators to monitor the activities of the platform.

The dashboard can include:
- Total registered users.
- Total submitted complaints.
- Pending complaints.
- Complaints currently in progress.
- Successfully resolved complaints.
- High-priority complaints.
- Department-wise complaint distribution.
- Recent complaint submissions.
- Geographical distribution of problems.
Administrators can open individual complaint records, review uploaded photographs, examine AI-generated predictions and update complaint statuses.

The dashboard can also provide filters that allow administrators to view complaints according to their category, severity, status and location.

By providing a centralized management interface, the system makes complaint administration more organized.
15. Community Participation and Upvoting
Civic Reporter encourages citizens to participate actively in identifying and reporting public problems.

Sometimes multiple people experience the same civic issue but submit separate complaints because they do not know that another citizen has already reported it.

To reduce this problem, Civic Reporter can introduce a community upvoting mechanism.

Citizens can explore existing complaints and support those affecting their surroundings.

For example, if one citizen reports a large pothole and several other citizens experience the same problem, they can upvote the existing complaint.

The number of supporting users can help administrators understand the community impact of the reported issue.

However, upvotes should not automatically determine the actual severity of a complaint. Safety-related issues should still receive appropriate priority even when only one person reports them.

This feature encourages community participation and improves awareness of local civic problems.
16. Community Hero Feature
The Community Hero feature is designed to recognize citizens who actively contribute to improving their communities.

Citizens who consistently report genuine civic problems, provide useful information and participate responsibly can receive recognition through the platform.

Possible recognition mechanisms include:
- Community contribution points.
- Achievement badges.
- Reporting milestones.
- Recognition for verified reports.
- Community participation statistics.
The main objective is to encourage responsible citizenship and motivate people to participate in maintaining clean, safe and well-developed public spaces.
17. Authentication and Security
Security is an important part of any web-based application because the platform stores user information and complaint records.

Civic Reporter uses authentication and authorization mechanisms to control access to different application features.

User authentication verifies the identity of registered users.

JWT-based authentication can be used to maintain authenticated sessions, while password hashing helps protect stored passwords.

Role-based authorization separates the permissions of citizens and administrators.

For example:
- Citizens can submit complaints and view permitted complaint information.
- Administrators can manage complaints and update their statuses.
- Authorized administrators can assign complaints to departments.
- Restricted operations require appropriate permissions.
The backend should validate incoming data and protect sensitive API routes.

Additional security measures can include rate limiting, input validation, secure file uploads, HTTPS, proper token handling and protection against unauthorized access.

Uploaded images should also be checked for supported file formats and size restrictions.
18. Working Process of Civic Reporter
The complete working process of Civic Reporter can be explained through the following steps.

Step 1: User Registration

A new citizen creates an account by providing the required registration information.

Step 2: User Login

The registered citizen logs into the application through the authentication system.

Step 3: Opening the Reporting Section

The citizen accesses the complaint reporting page from the dashboard.

Step 4: Uploading an Image

The citizen captures or selects a photograph showing the civic problem.

Step 5: Entering Complaint Information

The user provides a title and description explaining the issue.

Step 6: Location Selection

The system requests geographical permission or allows the citizen to select the affected location manually.

Step 7: AI Image Analysis

The uploaded photograph is processed by the image classification component to identify the possible civic issue.

Step 8: Text Analysis

The AI service analyzes the complaint description and extracts relevant information.

Step 9: Severity Prediction

The system generates an estimated severity level based on the available information.

Step 10: Duplicate Detection

The application checks for potentially similar complaints using available text and geographical information.

Step 11: Complaint Registration

After successful validation, the complaint is stored in the database.

Step 12: Administrator Review

The administrator views the submitted complaint and reviews its information.

Step 13: Department Assignment

The complaint is assigned to the appropriate municipal department.

Step 14: Complaint Resolution

The responsible department works on resolving the reported problem.

Step 15: Status Update

The administrator updates the complaint status.

Step 16: Citizen Notification

The citizen can view the latest complaint status through the application.

This complete process provides an organized method of reporting and managing civic issues.
19. System Architecture
The Civic Reporter system follows a frontend-backend-database architecture with an additional AI processing layer.

The frontend communicates with the backend through REST APIs. The backend validates requests and communicates with the database and AI services.

The overall architecture can be represented as:
Citizen / Administrator

Web browser and application interface
React.js Frontend

Dashboard · Complaint Forms · Maps · Admin Panel
REST API Requests
Node.js + Express.js Backend

Authentication · Validation · Complaint Management
AI Services

Image Classification · Text Analysis · Severity · Similarity
MongoDB

Users · Complaints · Locations · Status Records
Municipal Administration and Resolution

Department Assignment · Monitoring · Status Updates
The architecture separates different responsibilities and allows individual components to be upgraded without completely changing the application.
20. Advantages of Civic Reporter
Civic Reporter provides several advantages compared with traditional complaint reporting methods.
1. Easy Reporting: Citizens can submit complaints through a simple web interface.
2. AI Assistance: AI can help identify and categorize civic problems.
3. Accurate Location Information: Geolocation helps identify affected areas.
4. Better Prioritization: Severity classification can help authorities identify urgent complaints.
5. Centralized Management: Complaints are stored in a centralized database.
6. Improved Transparency: Citizens can monitor complaint progress.
7. Reduced Duplication: Similarity detection can identify potentially repeated complaints.
8. Department Organization: Complaints can be directed to suitable departments.
9. Community Engagement: Citizens can support existing complaints.
10. Administrative Efficiency: A dashboard simplifies complaint monitoring.
11. Data Visualization: Maps and statistics provide better understanding of civic problems.
12. Scalability: The system can be extended to support additional categories and geographical regions.
21. Limitations of the System
Although Civic Reporter provides several useful features, certain limitations must be considered.
- AI classification accuracy depends on the quality and diversity of training data.
- Poor-quality photographs may reduce classification accuracy.
- Geolocation accuracy depends on device capabilities and location permissions.
- Internet connectivity is required for most application features.
- AI API usage may introduce operational costs.
- Incorrect or misleading user submissions may require manual verification.
- AI-generated severity predictions may not always reflect the actual risk.
- Duplicate detection may incorrectly identify two separate complaints as similar.
- Municipal department integration requires cooperation from relevant authorities.
- The application cannot independently guarantee that municipal authorities will resolve reported issues.
These limitations can be reduced through improved training datasets, human verification, reliable infrastructure and collaboration with municipal departments.
22. Future Scope
Civic Reporter has significant potential for future development.

1. Self-Trained Image Classification Model

The platform can be enhanced by developing a dedicated image classification model trained on a carefully prepared dataset of civic issues. The dataset can include potholes, garbage accumulation, broken streetlights, drainage problems, water leakage and other infrastructure-related issues.

A pretrained convolutional neural network can be used as a starting point and fine-tuned using collected and labeled images.

2. Advanced Severity Prediction

Future versions can use more advanced AI models to estimate issue severity by considering visual damage, textual descriptions, geographical context and public safety indicators.

3. Real-Time Municipal Integration

The platform can be integrated with municipal management systems to allow authorized departments to receive and process complaints directly.

4. Automated SLA Tracking

Service Level Agreements can be introduced to define expected response and resolution periods for different complaint categories.

The system can monitor deadlines and generate alerts when complaints remain unresolved beyond their expected timelines.

5. Multilingual Support

The application can support regional languages such as Marathi, Hindi and English, allowing more citizens to use the platform comfortably.

6. Mobile Application

A dedicated Android and iOS application can be developed to make reporting more convenient.

7. Advanced Geospatial Analytics

Future versions can analyze geographical complaint patterns and identify areas with repeated infrastructure problems.

8. Predictive Maintenance

Historical complaint information can be analyzed to identify locations that may require preventive maintenance.

9. Evidence-Based Resolution Verification

Authorities can upload photographs after completing repair work. Citizens or administrators can review the evidence before marking complaints as resolved.

10. Automated Notifications

Email, SMS and push notifications can be introduced to inform users about complaint registration, department assignment and resolution updates.

11. Multimodal AI Analysis

Future versions can combine image, text and potentially video information to improve complaint understanding.

12. Smart City Integration

The platform can eventually become part of a larger smart city ecosystem by integrating with other authorized public infrastructure monitoring systems.
23. Social Impact
Civic Reporter aims to create a positive social impact by encouraging citizens to participate in improving their local surroundings.

Public infrastructure problems are not only administrative concerns; they also affect people's everyday lives. Damaged roads can create transportation difficulties, garbage accumulation can affect environmental cleanliness, broken streetlights can reduce visibility and water leakage can result in unnecessary water wastage.

By providing an accessible reporting platform, Civic Reporter can help citizens communicate these problems more effectively.

The platform also promotes digital participation, responsible citizenship and transparency in public service management.

Its community-oriented features encourage people to work collectively instead of treating civic problems as individual concerns.

In the long term, the availability of organized complaint information can help authorities understand public requirements and make more informed maintenance decisions.

However, the actual social impact will depend on citizen adoption, the accuracy of the AI components and cooperation from municipal authorities.
24. Conclusion
Civic Reporter is an AI-driven civic issue reporting and municipal complaint management platform designed to address the limitations of traditional public grievance reporting systems. It combines modern web technologies, Artificial Intelligence, geolocation services, database management and interactive data visualization to provide a centralized digital solution for identifying and managing civic problems.

The platform allows citizens to report issues such as potholes, garbage accumulation, broken streetlights, water leakage and drainage blockages by uploading photographs, entering descriptions and selecting the affected geographical location. AI-based components assist in identifying complaint categories, analyzing descriptions, estimating severity and detecting potentially duplicate reports.

The administrative dashboard provides a structured environment for reviewing complaints, assigning them to appropriate departments and monitoring their progress. Features such as interactive maps, complaint status tracking, community upvoting and Community Hero recognition encourage greater citizen participation and improve the visibility of reported problems.

One of the major strengths of Civic Reporter is its ability to combine multiple technologies into a single workflow. Rather than treating image recognition, location tracking, complaint management and administrative monitoring as separate activities, the platform connects them through a centralized system.

The proposed system also provides opportunities for future research and development, particularly in self-trained image classification, multimodal AI analysis, automated SLA monitoring, geospatial analytics and predictive maintenance.

In conclusion, Civic Reporter represents a practical application of Artificial Intelligence and full-stack web development in the field of smart city management and digital governance. Its primary vision is to make civic issue reporting easier for citizens, complaint management more organized for administrators and public infrastructure monitoring more transparent and data-driven. By bridging the communication gap between citizens and municipal authorities, Civic Reporter aims to contribute towards cleaner, safer, smarter and more responsive communities.
Project Vision: "Report a Problem. Track the Progress. Build a Better Community."

Note: This is a proposed system description. Features such as self-trained CNN classification, tamper-proof verification, automated SLA enforcement and direct municipal integration should be described as implemented only if they are actually developed and tested in your project. # Civic Reporter — Frontend

An intelligent, citizen-centric civic issue reporting and management platform designed to simplify communication between citizens, municipal authorities, and field workers.

Built using React and Vite, the frontend provides a responsive, accessible, and interactive interface for reporting civic issues, monitoring complaint progress, and managing municipal operations.

---

## Overview

Civic Reporter combines Artificial Intelligence, geolocation services, and digital complaint management to improve the efficiency and transparency of civic governance.

The frontend serves as the primary interaction layer between users and backend services, providing a seamless experience across citizen, administrator, and worker interfaces.

## Key Features

### Citizen Portal

- Secure user registration and authentication.
- Image-based civic issue reporting.
- Automatic location detection and geotagging.
- AI-powered civic issue identification.
- Intelligent complaint categorization.
- Automated authority identification.
- Duplicate complaint detection.
- Complaint upvoting and community participation.
- Percentage-based complaint progress tracking.
- Complaint history and resolution updates.

### Administrative Dashboard

- Role-based administrative access.
- Centralized complaint management.
- Department-specific complaint filtering.
- Worker registration and management.
- Complaint assignment and monitoring.
- Geographic visualization of reported issues.
- Resolution evidence verification.
- Complaint status and performance monitoring.

### Worker Portal

- Secure worker authentication.
- Assigned task management.
- Complaint location and issue details.
- Task progress updates.
- Resolution image submission.
- Location-based field operations.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Component-based frontend development |
| Vite | Fast development server and optimized production builds |
| JavaScript | Application logic and interactivity |
| Tailwind CSS | Responsive styling and UI development |
| React Context API | Global state and authentication management |
| Firebase Authentication | Secure user authentication |
| Firebase Firestore | User profile and role information management |
| REST APIs | Communication with backend services |
| Geolocation API | Device location acquisition |
| Nominatim | Reverse geocoding and address identification |
| ESLint | Code quality and consistency |
| Git & GitHub | Version control and collaboration |

---

## Why React and Vite?

### React

React provides a modular and reusable component-based architecture, making the application easier to develop, maintain, and scale.

- Reusable UI components.
- Efficient interface rendering.
- Simplified state management.
- Strong ecosystem and community support.
- Suitable for complex dashboards and interactive applications.

### Vite

Vite provides a modern development environment with fast startup times and optimized build performance.

- Fast development server.
- Hot Module Replacement (HMR).
- Efficient module loading.
- Optimized production builds.
- Minimal configuration.
- Seamless React integration.

---

## Application Architecture

The frontend follows a modular architecture that separates presentation, application logic, authentication, and backend communication.

```text
User Interface
      |
React Components & Pages
      |
Context API / Application State
      |
API Service Layer
      |
Backend REST APIs
      |
Database, AI & External Services
```

This architecture improves maintainability, scalability, code reusability, and separation of concerns.

---

## Recommended Project Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── layouts/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   ├── utils/
│   ├── config/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
├── .env.example
├── .gitignore
├── eslint.config.js
├── vite.config.js
├── package.json
└── README.md
```

| Directory | Responsibility |
|---|---|
| assets | Images, icons, fonts, and static resources |
| components | Reusable interface components |
| pages | Application pages and dashboards |
| layouts | Shared page layouts and navigation |
| context | Authentication and global application state |
| hooks | Reusable React hooks |
| services | Backend API communication |
| utils | Common helper functions |
| config | Application and service configuration |

---

## Getting Started

### Prerequisites

Ensure the following tools are installed:

- Node.js — a version compatible with the project's Vite version.
- npm.
- Git.
- Visual Studio Code or another preferred code editor.
- A configured Civic Reporter backend.
- Firebase project credentials.

### Installation

**Step 1: Clone the repository**

```bash
git clone <repository-url>
```

**Step 2: Navigate to the frontend directory**

```bash
cd frontend
```

**Step 3: Install dependencies**

```bash
npm install
```

**Step 4: Configure environment variables**

Create a `.env` file in the frontend root directory using the project's environment configuration.

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api

VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

**Step 5: Start the development server**

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

The development server supports Hot Module Replacement, allowing changes to appear without manually refreshing the entire application.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm install` | Installs project dependencies |
| `npm run dev` | Starts the development server |
| `npm run build` | Generates an optimized production build |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Checks source code for linting issues |

---

## Authentication and Authorization

The application uses Firebase Authentication to manage user identity and authentication sessions.

The authentication workflow consists of:

1. The user registers or signs in.
2. Firebase authenticates the user's identity.
3. A Firebase ID token is obtained.
4. The frontend sends the token with protected API requests.
5. The backend validates the token and verifies user permissions.
6. The user receives access to the appropriate application interface.

The frontend supports role-specific interfaces for citizens, administrators, and workers.

Backend authorization must remain the primary security mechanism. Frontend route protection alone is not sufficient to prevent unauthorized access.

---

## API Integration

The frontend communicates with backend services through REST APIs.

The API integration layer handles:

- Complaint submission and retrieval.
- Image upload requests.
- AI-based issue analysis.
- Duplicate complaint verification.
- Authority identification.
- Worker registration and task assignment.
- Complaint progress updates.
- Resolution evidence submission.
- Authentication token handling.
- Error handling and response processing.

Centralizing API communication improves code maintainability and reduces repetitive logic across application components.

---

## State Management

React Context API is used to manage shared application state where appropriate.

Common use cases include:

- Authenticated user information.
- User roles and permissions.
- Authentication session management.
- Shared application preferences.

Local component state is managed using React hooks such as `useState` and `useEffect`.

This approach avoids unnecessary state management complexity while maintaining a clean and maintainable application architecture.

---

## UI/UX Design Principles

The frontend emphasizes usability, accessibility, and professional visual design.

- Clean and consistent visual hierarchy.
- Responsive layouts across desktop, tablet, and mobile devices.
- Consistent typography and spacing.
- Accessible navigation and form controls.
- Skeleton loading states.
- Clear error and success messages.
- Meaningful empty states.
- Smooth and purposeful micro-interactions.
- Minimal visual distractions.
- User-friendly complaint submission workflows.

The design prioritizes functionality and clarity over unnecessary decorative elements.

---

## Performance Optimization

Recommended performance optimization practices include:

- Component-level lazy loading.
- Route-based code splitting.
- Optimized image loading.
- Reduced unnecessary component re-rendering.
- Efficient API request handling.
- Debounced search and filtering.
- Pagination for large complaint datasets.
- Optimized production asset bundling.
- Reusable components and centralized application logic.

---

## Security Guidelines

- Never expose backend secrets in frontend code.
- Do not commit sensitive `.env` files to GitHub.
- Validate user inputs before submitting requests.
- Include authentication tokens with protected API requests.
- Enforce authorization through backend services.
- Validate uploaded file types and sizes.
- Use HTTPS in production environments.
- Restrict access to sensitive user and worker location information.
- Request location permissions only when necessary.

**Important:** Environment variables prefixed with `VITE_` are accessible in the client-side application. Private API keys, database credentials, Firebase Admin credentials, and other server-side secrets must remain on the backend.

---

## ESLint Configuration

ESLint helps maintain consistent coding standards and identify potential programming errors.

Run the following command to analyze the codebase:

```bash
npm run lint
```

Developers should follow consistent naming conventions, maintain reusable components, avoid unnecessary dependencies, and resolve linting issues before submitting changes.

For future TypeScript migration, type-aware linting can be introduced using `typescript-eslint`.

---

## React Compiler

The React Compiler is optional and can be evaluated as a future optimization based on the project's performance requirements.

Before enabling it, developers should assess compatibility, build performance, and application behavior.

Official documentation:

https://react.dev/learn/react-compiler/installation

---

## Production Build

Generate the production-ready application using:

```bash
npm run build
```

Vite generates optimized static assets inside the `dist/` directory.

Preview the production build locally:

```bash
npm run preview
```

---

## Deployment

The frontend can be deployed using static hosting platforms such as:

- Vercel.
- Netlify.
- Firebase Hosting.
- AWS S3 with CloudFront.

Before deployment:

1. Configure production environment variables.
2. Update the backend API URL.
3. Configure Firebase authorized domains.
4. Verify backend CORS settings.
5. Enable HTTPS.
6. Configure SPA routing fallbacks.
7. Test authentication and complaint workflows.
8. Verify responsive layouts across devices.

---

## Troubleshooting

| Issue | Recommended Solution |
|---|---|
| Development server fails to start | Verify Node.js compatibility and reinstall dependencies |
| Firebase authentication fails | Check Firebase configuration and authorized domains |
| Backend API requests fail | Verify API URL, backend availability, and CORS configuration |
| Location detection fails | Enable browser location permissions and use a secure context |
| Image upload fails | Check file format, upload limits, and backend configuration |
| Blank page after deployment | Check build configuration and browser console errors |
| Page refresh returns 404 | Configure SPA routing fallbacks |
| Environment variables are undefined | Verify the `VITE_` prefix and restart the development server |
| Production build fails | Review dependency compatibility and build error logs |

---

## Future Enhancements

- Progressive Web Application (PWA) support.
- Offline complaint drafts.
- Regional language support.
- Real-time complaint notifications.
- Advanced geographic heatmaps.
- Improved accessibility.
- Departmental performance visualization.
- Enhanced mobile reporting experience.
- Automated frontend testing.
- TypeScript migration.
- Advanced caching and API state management.

---

## Contribution Guidelines

Contributors should:

1. Create a dedicated branch for each feature or bug fix.
2. Follow the existing application architecture.
3. Maintain consistent coding and design standards.
4. Test changes before submitting a pull request.
5. Write meaningful commit messages.
6. Avoid committing credentials or sensitive information.
7. Update relevant documentation when introducing new functionality.

---

## Official Documentation

- React — https://react.dev/
- Vite — https://vite.dev/
- Tailwind CSS — https://tailwindcss.com/docs
- Firebase — https://firebase.google.com/docs
- ESLint — https://eslint.org/docs/latest/
- JavaScript — https://developer.mozilla.org/

---

## License

Refer to the project's `LICENSE` file for applicable usage, modification, and distribution terms.

---

## Project Vision

Civic Reporter aims to bridge the gap between citizens and municipal authorities through intelligent automation, transparent complaint management, and accessible digital services.

The frontend plays a central role in delivering a reliable, intuitive, and professional user experience that encourages citizen participation and supports efficient municipal operations.

**Civic Reporter — Report Smarter. Resolve Faster. Build Better Communities.**
# Civic Reporter — Frontend

An intelligent, citizen-centric civic issue reporting and management platform designed to simplify communication between citizens, municipal authorities, and field workers.

Built using React and Vite, the frontend provides a responsive, accessible, and interactive interface for reporting civic issues, monitoring complaint progress, and managing municipal operations.

---

## Overview

Civic Reporter combines Artificial Intelligence, geolocation services, and digital complaint management to improve the efficiency and transparency of civic governance.

The frontend serves as the primary interaction layer between users and backend services, providing a seamless experience across citizen, administrator, and worker interfaces.

## Key Features

### Citizen Portal

- Secure user registration and authentication.
- Image-based civic issue reporting.
- Automatic location detection and geotagging.
- AI-powered civic issue identification.
- Intelligent complaint categorization.
- Automated authority identification.
- Duplicate complaint detection.
- Complaint upvoting and community participation.
- Percentage-based complaint progress tracking.
- Complaint history and resolution updates.

### Administrative Dashboard

- Role-based administrative access.
- Centralized complaint management.
- Department-specific complaint filtering.
- Worker registration and management.
- Complaint assignment and monitoring.
- Geographic visualization of reported issues.
- Resolution evidence verification.
- Complaint status and performance monitoring.

### Worker Portal

- Secure worker authentication.
- Assigned task management.
- Complaint location and issue details.
- Task progress updates.
- Resolution image submission.
- Location-based field operations.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Component-based frontend development |
| Vite | Fast development server and optimized production builds |
| JavaScript | Application logic and interactivity |
| Tailwind CSS | Responsive styling and UI development |
| React Context API | Global state and authentication management |
| Firebase Authentication | Secure user authentication |
| Firebase Firestore | User profile and role information management |
| REST APIs | Communication with backend services |
| Geolocation API | Device location acquisition |
| Nominatim | Reverse geocoding and address identification |
| ESLint | Code quality and consistency |
| Git & GitHub | Version control and collaboration |

---

## Why React and Vite?

### React

React provides a modular and reusable component-based architecture, making the application easier to develop, maintain, and scale.

- Reusable UI components.
- Efficient interface rendering.
- Simplified state management.
- Strong ecosystem and community support.
- Suitable for complex dashboards and interactive applications.

### Vite

Vite provides a modern development environment with fast startup times and optimized build performance.

- Fast development server.
- Hot Module Replacement (HMR).
- Efficient module loading.
- Optimized production builds.
- Minimal configuration.
- Seamless React integration.

---

## Application Architecture

The frontend follows a modular architecture that separates presentation, application logic, authentication, and backend communication.

```text
User Interface
      |
React Components & Pages
      |
Context API / Application State
      |
API Service Layer
      |
Backend REST APIs
      |
Database, AI & External Services
```

This architecture improves maintainability, scalability, code reusability, and separation of concerns.

---

## Recommended Project Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── layouts/
│   ├── context/
│   ├── hooks/
│   ├── services/
│   ├── utils/
│   ├── config/
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
├── .env.example
├── .gitignore
├── eslint.config.js
├── vite.config.js
├── package.json
└── README.md
```

| Directory | Responsibility |
|---|---|
| assets | Images, icons, fonts, and static resources |
| components | Reusable interface components |
| pages | Application pages and dashboards |
| layouts | Shared page layouts and navigation |
| context | Authentication and global application state |
| hooks | Reusable React hooks |
| services | Backend API communication |
| utils | Common helper functions |
| config | Application and service configuration |

---

## Getting Started

### Prerequisites

Ensure the following tools are installed:

- Node.js — a version compatible with the project's Vite version.
- npm.
- Git.
- Visual Studio Code or another preferred code editor.
- A configured Civic Reporter backend.
- Firebase project credentials.

### Installation

**Step 1: Clone the repository**

```bash
git clone <repository-url>
```

**Step 2: Navigate to the frontend directory**

```bash
cd frontend
```

**Step 3: Install dependencies**

```bash
npm install
```

**Step 4: Configure environment variables**

Create a `.env` file in the frontend root directory using the project's environment configuration.

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api

VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

**Step 5: Start the development server**

```bash
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

The development server supports Hot Module Replacement, allowing changes to appear without manually refreshing the entire application.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm install` | Installs project dependencies |
| `npm run dev` | Starts the development server |
| `npm run build` | Generates an optimized production build |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Checks source code for linting issues |

---

## Authentication and Authorization

The application uses Firebase Authentication to manage user identity and authentication sessions.

The authentication workflow consists of:

1. The user registers or signs in.
2. Firebase authenticates the user's identity.
3. A Firebase ID token is obtained.
4. The frontend sends the token with protected API requests.
5. The backend validates the token and verifies user permissions.
6. The user receives access to the appropriate application interface.

The frontend supports role-specific interfaces for citizens, administrators, and workers.

Backend authorization must remain the primary security mechanism. Frontend route protection alone is not sufficient to prevent unauthorized access.

---

## API Integration

The frontend communicates with backend services through REST APIs.

The API integration layer handles:

- Complaint submission and retrieval.
- Image upload requests.
- AI-based issue analysis.
- Duplicate complaint verification.
- Authority identification.
- Worker registration and task assignment.
- Complaint progress updates.
- Resolution evidence submission.
- Authentication token handling.
- Error handling and response processing.

Centralizing API communication improves code maintainability and reduces repetitive logic across application components.

---

## State Management

React Context API is used to manage shared application state where appropriate.

Common use cases include:

- Authenticated user information.
- User roles and permissions.
- Authentication session management.
- Shared application preferences.

Local component state is managed using React hooks such as `useState` and `useEffect`.

This approach avoids unnecessary state management complexity while maintaining a clean and maintainable application architecture.

---

## UI/UX Design Principles

The frontend emphasizes usability, accessibility, and professional visual design.

- Clean and consistent visual hierarchy.
- Responsive layouts across desktop, tablet, and mobile devices.
- Consistent typography and spacing.
- Accessible navigation and form controls.
- Skeleton loading states.
- Clear error and success messages.
- Meaningful empty states.
- Smooth and purposeful micro-interactions.
- Minimal visual distractions.
- User-friendly complaint submission workflows.

The design prioritizes functionality and clarity over unnecessary decorative elements.

---

## Performance Optimization

Recommended performance optimization practices include:

- Component-level lazy loading.
- Route-based code splitting.
- Optimized image loading.
- Reduced unnecessary component re-rendering.
- Efficient API request handling.
- Debounced search and filtering.
- Pagination for large complaint datasets.
- Optimized production asset bundling.
- Reusable components and centralized application logic.

---

## Security Guidelines

- Never expose backend secrets in frontend code.
- Do not commit sensitive `.env` files to GitHub.
- Validate user inputs before submitting requests.
- Include authentication tokens with protected API requests.
- Enforce authorization through backend services.
- Validate uploaded file types and sizes.
- Use HTTPS in production environments.
- Restrict access to sensitive user and worker location information.
- Request location permissions only when necessary.

**Important:** Environment variables prefixed with `VITE_` are accessible in the client-side application. Private API keys, database credentials, Firebase Admin credentials, and other server-side secrets must remain on the backend.

---

## ESLint Configuration

ESLint helps maintain consistent coding standards and identify potential programming errors.

Run the following command to analyze the codebase:

```bash
npm run lint
```

Developers should follow consistent naming conventions, maintain reusable components, avoid unnecessary dependencies, and resolve linting issues before submitting changes.

For future TypeScript migration, type-aware linting can be introduced using `typescript-eslint`.

---

## React Compiler

The React Compiler is optional and can be evaluated as a future optimization based on the project's performance requirements.

Before enabling it, developers should assess compatibility, build performance, and application behavior.

Official documentation:

https://react.dev/learn/react-compiler/installation

---

## Production Build

Generate the production-ready application using:

```bash
npm run build
```

Vite generates optimized static assets inside the `dist/` directory.

Preview the production build locally:

```bash
npm run preview
```

---

## Deployment

The frontend can be deployed using static hosting platforms such as:

- Vercel.
- Netlify.
- Firebase Hosting.
- AWS S3 with CloudFront.

Before deployment:

1. Configure production environment variables.
2. Update the backend API URL.
3. Configure Firebase authorized domains.
4. Verify backend CORS settings.
5. Enable HTTPS.
6. Configure SPA routing fallbacks.
7. Test authentication and complaint workflows.
8. Verify responsive layouts across devices.

---

## Troubleshooting

| Issue | Recommended Solution |
|---|---|
| Development server fails to start | Verify Node.js compatibility and reinstall dependencies |
| Firebase authentication fails | Check Firebase configuration and authorized domains |
| Backend API requests fail | Verify API URL, backend availability, and CORS configuration |
| Location detection fails | Enable browser location permissions and use a secure context |
| Image upload fails | Check file format, upload limits, and backend configuration |
| Blank page after deployment | Check build configuration and browser console errors |
| Page refresh returns 404 | Configure SPA routing fallbacks |
| Environment variables are undefined | Verify the `VITE_` prefix and restart the development server |
| Production build fails | Review dependency compatibility and build error logs |

---

## Future Enhancements

- Progressive Web Application (PWA) support.
- Offline complaint drafts.
- Regional language support.
- Real-time complaint notifications.
- Advanced geographic heatmaps.
- Improved accessibility.
- Departmental performance visualization.
- Enhanced mobile reporting experience.
- Automated frontend testing.
- TypeScript migration.
- Advanced caching and API state management.

---

## Contribution Guidelines

Contributors should:

1. Create a dedicated branch for each feature or bug fix.
2. Follow the existing application architecture.
3. Maintain consistent coding and design standards.
4. Test changes before submitting a pull request.
5. Write meaningful commit messages.
6. Avoid committing credentials or sensitive information.
7. Update relevant documentation when introducing new functionality.

---

## Official Documentation

- React — https://react.dev/
- Vite — https://vite.dev/
- Tailwind CSS — https://tailwindcss.com/docs
- Firebase — https://firebase.google.com/docs
- ESLint — https://eslint.org/docs/latest/
- JavaScript — https://developer.mozilla.org/

---

## License

Refer to the project's `LICENSE` file for applicable usage, modification, and distribution terms.

---

## Project Vision

Civic Reporter aims to bridge the gap between citizens and municipal authorities through intelligent automation, transparent complaint management, and accessible digital services.

The frontend plays a central role in delivering a reliable, intuitive, and professional user experience that encourages citizen participation and supports efficient municipal operations.

**Civic Reporter — Report Smarter. Resolve Faster. Build Better Communities.**


16.1 Introduction
The Admin Dashboard is one of the most important modules of the Civic Reporter application. It provides a centralized platform for municipal authorities and administrators to manage, monitor, verify, and resolve civic complaints submitted by citizens.

The main purpose of the Admin Dashboard is to make municipal complaint management faster, more transparent, organized, and efficient through Artificial Intelligence (AI), geospatial technology, and automated complaint tracking.

In traditional complaint management systems, citizens often face difficulties tracking their complaints. Municipal authorities may also struggle to identify high-priority problems, assign complaints to the correct departments, and monitor the progress of ongoing work.

Civic Reporter addresses these challenges by providing an intelligent administrative dashboard where administrators can view all submitted complaints, analyze their severity, assign them to appropriate departments, and monitor their resolution status.

The dashboard acts as a communication bridge between citizens and municipal authorities.
16.2 Main Objectives of the Admin Dashboard
The primary objectives are:
1. Centralized Complaint Management: Display all citizen complaints in one place.
2. Complaint Verification: Verify whether submitted complaints contain valid information and images.
3. AI-Based Prioritization: Identify high-severity civic issues using AI analysis.
4. Department Assignment: Assign complaints to the appropriate municipal departments.
5. Live Complaint Monitoring: Track complaints from submission to resolution.
6. Geographical Monitoring: Identify complaint locations using GPS coordinates and map integration.
7. Performance Monitoring: Monitor municipal department performance.
8. Transparency: Provide administrators with clear information about complaint progress.
9. Automated Status Updates: Maintain updated complaint statuses.
10. Data Analytics: Generate reports about civic issues and complaint resolution.
16.3 Admin Dashboard Interface






















16














The Admin Dashboard can contain the following sections:
Section	Description
Overview	Displays overall complaint statistics
All Complaints	Lists all citizen complaints
Pending Complaints	Shows complaints awaiting action
In Progress	Displays ongoing municipal work
Resolved	Displays completed complaints
High Priority	Shows critical civic issues
Live Map	Displays complaint locations
Departments	Manages municipal departments
Analytics	Displays complaint statistics
User Management	Manages citizen and administrator accounts

16.4 Dashboard Overview and Statistics
The overview section provides a quick summary of the complete civic reporting system.

It displays important statistics through dashboard cards.

Example:
1,250
Total Complaints


320
Pending Complaints


180
In Progress


750
Resolved Complaints



Illustrative dashboard statistics, not actual Civic Reporter production data.These statistics help administrators understand the current condition of civic complaint management without manually checking individual records.
16.5 All Complaints Management
The All Complaints section displays every complaint registered by citizens.

Each complaint record can contain:
- Complaint ID
- Citizen name
- Complaint title
- Civic issue category
- Description
- Uploaded image
- GPS location
- Submission date
- AI-detected severity
- Assigned department
- Current complaint status
Administrators can search, filter, sort, and inspect complaint records.

For example, if a citizen reports a pothole on a public road, the administrator can open the complaint and examine its image, location, description, and AI-generated severity assessment.
16.6 Complaint Verification System
Complaint verification helps prevent incorrect, incomplete, irrelevant, or duplicate reports from entering the municipal workflow.

The administrator can examine:
1. Whether the uploaded image is relevant.
2. Whether the complaint description matches the reported issue.
3. Whether the GPS location is available.
4. Whether the complaint contains sufficient information.
5. Whether a similar complaint already exists.
After verification, the administrator can accept the complaint, request additional information, flag it for review, or reject it with a reason.

This process improves the reliability of the complaint database.
16.7 AI-Based Severity Prioritization
One of the important features of Civic Reporter is AI-based severity analysis.

When a citizen uploads an image, the AI integration analyzes the available visual and textual information to identify the type and possible seriousness of the civic issue.

For example:
Civic Issue	Example Severity
Small road crack	Low
Medium pothole	Medium
Large dangerous pothole	High
Exposed electrical wire	Critical
Overflowing garbage	Medium/High
Major water leakage	High

The AI system can classify complaints into four priority levels:
- Low: Minor civic issues that require normal attention.
- Medium: Issues that should be addressed within a reasonable period.
- High: Significant issues requiring faster municipal action.
- Critical: Potentially dangerous issues requiring urgent human review and response.
The administrator can review and override AI-generated classifications.

Importantly, AI severity classification is a decision-support feature, not a replacement for municipal inspection.
16.8 Municipal Department Assignment
After verification, administrators can assign complaints to the relevant municipal departments.

For example:
Complaint Type	Assigned Department
Potholes	Road Maintenance
Broken Streetlights	Electrical Department
Garbage Accumulation	Sanitation Department
Water Leakage	Water Supply Department
Drainage Problems	Drainage Department
Damaged Public Property	Public Works Department

The department assignment process ensures that complaints reach the appropriate authorities.

Administrators can also change department assignments when a complaint has been incorrectly categorized.
16.9 Complaint Status Management
Civic Reporter provides a structured complaint lifecycle.
1. Submitted
   
   Citizen successfully registers a civic complaint.
2. Under Review
   
   Administrator checks the complaint details.
3. Verified
   
   Complaint is accepted for further action.
4. Assigned
   
   Complaint is assigned to the relevant department.
5. In Progress
   
   Municipal workers begin resolving the issue.
6. Resolved
   
   The responsible department completes the work.
7. Closed
   
   Complaint is formally closed after verification.

Administrators can update the status based on actual progress. Citizens can view the updated status through their dashboard.
16.10 Live Geospatial Complaint Monitoring








esri.com


The Live Map module provides geographical visualization of reported civic issues.

It uses GPS coordinates associated with complaints to display their locations on an interactive map.

Important capabilities include:
- Displaying complaint locations.
- Identifying areas with multiple civic problems.
- Filtering complaints by issue category.
- Viewing complaint severity through map markers.
- Identifying nearby reported issues.
- Monitoring geographically concentrated problems.
For example, if several citizens report potholes in the same area, administrators can identify the affected road section and coordinate maintenance work.

This feature helps municipal authorities understand not only individual complaints but also larger geographical patterns.
16.11 Department Performance Monitoring
The Admin Dashboard can monitor the performance of individual municipal departments.

Important performance indicators include:
- Total complaints assigned.
- Number of complaints resolved.
- Number of pending complaints.
- Average resolution time.
- Overdue complaints.
- Department-wise resolution percentage.
For example, administrators can compare the Road Maintenance Department and Sanitation Department to understand their complaint-handling performance.

These indicators help identify departments that require additional resources or administrative attention.
16.12 SLA Tracking and Automated Escalation
SLA stands for Service Level Agreement.

In Civic Reporter, SLA tracking can be used to monitor the expected time for resolving different types of civic complaints.

For example:
Priority	Illustrative Target
Low	7 days
Medium	4 days
High	24 hours
Critical	2 hours

These are proposed example targets, not official municipal service commitments.

The system can calculate the time elapsed since complaint submission and compare it with the configured deadline.

If a complaint exceeds its deadline, the system can:
1. Mark the complaint as overdue.
2. Notify the responsible department.
3. Alert the administrator.
4. Escalate the complaint to a senior authority.
5. Record the escalation history.
This feature helps prevent complaints from remaining unattended for long periods.
16.13 Notification Management
The Admin Dashboard can generate notifications for important events.

Examples include:
- New complaint received.
- High-severity issue detected.
- Complaint awaiting verification.
- Department assignment completed.
- Complaint deadline approaching.
- SLA deadline exceeded.
- Complaint marked as resolved.
- Citizen submits additional information.
Notifications can be displayed inside the dashboard and optionally delivered through email or other configured communication services.
16.14 User Management
The User Management section allows administrators to manage registered users.

Possible operations include:
- Viewing registered citizens.
- Viewing municipal staff accounts.
- Managing administrator roles.
- Activating or deactivating accounts.
- Reviewing reported misuse.
- Managing permissions.
Role-based access control ensures that different users have different levels of access.

For example:
Role	Permissions
Super Admin	Complete system management
Admin	Complaint and department management
Department Officer	Assigned department complaints
Municipal Worker	Assigned work updates
Citizen	Own complaint tracking

Sensitive administrative actions should be restricted to authorized users.
16.15 Complaint Analytics and Reports
The analytics section helps administrators understand civic problems using historical and current complaint data.

The system can generate reports based on:
- Daily complaint submissions.
- Weekly complaint statistics.
- Monthly complaint statistics.
- Issue category distribution.
- Area-wise civic problems.
- Department-wise performance.
- Severity distribution.
- Resolution rates.
- Average resolution time.
Example of complaint category distribution:


Drainage

Garbage

Other

Road Issues

Streetlights

Water Leakage
















Illustrative analytics data for demonstrating the dashboard.These reports can help municipal authorities identify recurring civic problems and make better infrastructure and resource-allocation decisions.
16.16 Technology Used in the Admin Dashboard
The Admin Dashboard can be developed using the following technologies:
Technology	Purpose
React.js	Frontend development
JavaScript	Application functionality
Tailwind CSS	Dashboard styling
Lucide React	Icons
