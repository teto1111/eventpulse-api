const request = require('supertest');
const mongoose = require('mongoose');
const { app, connectDB } = require('../server');

beforeAll(async () => {
  const testUri = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/eventpulse_test';
  await connectDB(testUri);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

describe('Auth', () => {
  it('should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@test.com', password: '123456' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
  });

  it('should not register with duplicate email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'test@test.com', password: '123456' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Another', email: 'test@test.com', password: '123456' });
    expect(res.statusCode).toBe(400);
  });

  it('should login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@test.com', password: '123456' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});