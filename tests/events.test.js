const request = require('supertest');
const mongoose = require('mongoose');
const { app, connectDB } = require('../server');

let token, eventId;

beforeAll(async () => {
  const testUri = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/eventpulse_test';
  await connectDB(testUri);

  // Mock Socket.io for testing
  app.set('io', { emit: () => {} });

  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'EventTester', email: 'event@test.com', password: '123456' });
  token = res.body.token;
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

describe('Events', () => {
  it('should create an event', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Test Event',
        date: new Date().toISOString(),
        venue: 'Test Venue',
        totalTickets: 50,
        price: 20
      });
    expect(res.statusCode).toBe(201);
    eventId = res.body._id;
  });

  it('should not create event without token', async () => {
    const res = await request(app)
      .post('/api/events')
      .send({ title: 'No Auth' });
    expect(res.statusCode).toBe(401);
  });

  it('should get all events', async () => {
    const res = await request(app).get('/api/events');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('should purchase tickets', async () => {
    const res = await request(app)
      .post('/api/tickets/purchase')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId, quantity: 2 });
    expect(res.statusCode).toBe(201);
    expect(res.body.event.availableTickets).toBe(48);
  });
});