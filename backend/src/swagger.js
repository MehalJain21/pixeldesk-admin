const swaggerUi = require("swagger-ui-express");

const spec = {
  openapi: "3.0.0",
  info: {
    title: "PixelDesk Admin API",
    version: "1.0.0",
    description: "Clients, invoices, email logs, trash and XP rewards.",
  },
  servers: [{ url: "http://localhost:5000" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Login and get a token",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  email: { type: "string", example: "mehal@test.com" },
                  password: { type: "string", example: "123456" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Returns token and user" } },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Current logged-in user",
        responses: { 200: { description: "User info" } },
      },
    },
    "/api/clients": {
      get: {
        tags: ["Clients"],
        summary: "List clients",
        responses: { 200: { description: "List of clients" } },
      },
      post: {
        tags: ["Clients"],
        summary: "Create a client (gives +10 XP)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string", example: "Test Client" },
                  email: { type: "string", example: "test@example.com" },
                  status: { type: "string", example: "LEAD" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Client created with reward" } },
      },
    },
    "/api/invoices": {
      get: {
        tags: ["Invoices"],
        summary: "List invoices",
        responses: { 200: { description: "List of invoices" } },
      },
    },
    "/api/trash": {
      get: {
        tags: ["Trash"],
        summary: "Deleted clients and invoices",
        responses: { 200: { description: "Trash items" } },
      },
    },
    "/api/gamification/me": {
      get: {
        tags: ["XP"],
        summary: "My XP, level, badges and rules",
        responses: { 200: { description: "XP info" } },
      },
    },
  },
};

function setupSwagger(app) {
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(spec));
}

module.exports = setupSwagger;