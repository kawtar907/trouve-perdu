const express = require('express');
const { createItem } = require('../controllers/itemController');

const router = express.Router();

router.post('/items', createItem);

module.exports = router;