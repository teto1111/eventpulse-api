const router = require('express').Router();
const Ticket = require('../models/Ticket');
const Event = require('../models/Event');
const auth = require('../middleware/auth');

// POST purchase tickets (PROTECTED)
router.post('/purchase', auth, async (req, res) => {
  try {
    const { eventId, quantity } = req.body;
    if (!eventId || !quantity) {
      return res.status(400).json({ message: 'eventId and quantity required' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (event.availableTickets < quantity) {
      return res.status(400).json({ message: 'Not enough tickets available' });
    }

    const ticket = await Ticket.create({
      event: eventId,
      user: req.user._id,
      quantity
    });

    event.availableTickets -= quantity;
    await event.save();

    // Real-time update
    const io = req.app.get('io');
    io.emit('ticketsUpdated', {
      eventId: event._id,
      availableTickets: event.availableTickets,
      totalTickets: event.totalTickets
    });

    res.status(201).json({ ticket, event });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// GET tickets for logged-in user (PROTECTED)
router.get('/my', auth, async (req, res) => {
  try {
    const tickets = await Ticket.find({ user: req.user._id }).populate('event');
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;