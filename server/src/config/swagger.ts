import swaggerJsdoc from 'swagger-jsdoc';

const swaggerOptions: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'JobTrack API',
      version: '1.0.0',
    },
    servers:
      process.env.NODE_ENV === 'production'
        ? [
            {
              url: 'https://jobtrack-server-hivd.onrender.com',
              description: 'Production server',
            },
          ]
        : [
            {
              url: 'http://localhost:3000',
              description: 'Local development server',
            },
          ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', readOnly: true },
            name: { type: 'string' },
            email: { type: 'string', format: 'email', readOnly: true },
          },
        },
        Application: {
          type: 'object',
          properties: {
            _id: { type: 'string', readOnly: true },
            company: { type: 'string' },
            jobTitle: { type: 'string' },
            status: {
              type: 'string',
              enum: ['wishlist', 'applied', 'interviewing', 'offer', 'closed'],
            },
            priority: { type: 'string', enum: ['low', 'medium', 'high'] },
            dateApplied: { type: 'string', format: 'date-time', nullable: true },
            nextAction: { type: 'string', nullable: true },
            nextActionAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        Contact: {
          type: 'object',
          properties: {
            _id: { type: 'string', readOnly: true },
            name: { type: 'string' },
            email: { type: 'string', format: 'email', nullable: true },
            phone: { type: 'string', nullable: true },
            company: { type: 'string', nullable: true },
            jobTitle: { type: 'string', nullable: true },
          },
        },
        Event: {
          type: 'object',
          properties: {
            _id: { type: 'string', readOnly: true },
            title: { type: 'string' },
            type: {
              type: 'string',
              enum: ['phone_screen', 'interview', 'assessment', 'follow_up', 'other'],
            },
            startsAt: { type: 'string', format: 'date-time' },
            applicationId: { type: 'string', readOnly: true },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(swaggerOptions);
