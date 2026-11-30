const Item = require('../models/Item');

const ALLOWED_FIELDS = [
  'title',
  'description',
  'type',
  'category',
  'location',
  'eventDate',
];

const SERVER_MANAGED_FIELDS = [
  'status',
  'createdAt',
  'updatedAt',
  'returnedAt',
];

function isText(value, min, max) {
  if (typeof value !== 'string') return false;
  const trimmedLength = value.trim().length;
  return trimmedLength >= min && trimmedLength <= max;
}

function isValidPastDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Vérifie l'existence réelle au calendrier (ex: 2026-02-31 échoue)
  const checkDate = new Date(year, month - 1, day);
  if (
    checkDate.getFullYear() !== year ||
    checkDate.getMonth() !== month - 1 ||
    checkDate.getDate() !== day
  ) {
    return false;
  }

  // Vérifie que la date n'est pas postérieure à aujourd'hui (heure locale du serveur)
  const endOfTodayLocal = new Date();
  endOfTodayLocal.setHours(23, 59, 59, 999);

  return checkDate <= endOfTodayLocal;
}

async function createItem(req, res) {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Corps de requête invalide' });
    }

    const keys = Object.keys(req.body);

    // RM03 : refuser si le client envoie status, createdAt, updatedAt ou returnedAt
    const forbiddenSent = keys.filter((key) =>
      SERVER_MANAGED_FIELDS.includes(key)
    );
    if (forbiddenSent.length > 0) {
      return res.status(400).json({
        error: 'Champs gérés uniquement par le serveur non autorisés',
        forbiddenFields: forbiddenSent,
      });
    }

    // Liste blanche : refuser tout champ inconnu
    const unknownKeys = keys.filter((key) => !ALLOWED_FIELDS.includes(key));
    if (unknownKeys.length > 0) {
      return res.status(400).json({
        error: 'Champs inconnus ou non autorisés',
        unknownFields: unknownKeys,
      });
    }

    const { title, description, type, category, location, eventDate } = req.body;

    // RM01 : vérifier que c'est une chaîne, appliquer trim(), puis contrôler la longueur
    if (!isText(title, 3, 100)) {
      return res.status(400).json({
        error: 'Le champ title doit contenir entre 3 et 100 caractères utiles',
      });
    }

    if (!isText(description, 10, 500)) {
      return res.status(400).json({
        error:
          'Le champ description doit contenir entre 10 et 500 caractères utiles',
      });
    }

    if (typeof type !== 'string' || !['perdu', 'trouve'].includes(type)) {
      return res.status(400).json({
        error: 'Le champ type doit être "perdu" ou "trouve"',
      });
    }

    if (!isText(category, 2, 100)) {
      return res.status(400).json({
        error: 'Le champ category est obligatoire et invalide',
      });
    }

    if (!isText(location, 2, 150)) {
      return res.status(400).json({
        error: 'Le champ location est obligatoire et invalide',
      });
    }

    // RM02 : format AAAA-MM-JJ, date réelle et non future
    if (!isValidPastDate(eventDate)) {
      return res.status(400).json({
        error:
          'Le champ eventDate doit être une date valide (AAAA-MM-JJ) non future',
      });
    }

    const [year, month, day] = eventDate.split('-').map(Number);

    // RM03 : le serveur fixe status = 'actif' et returnedAt = null
    const item = await Item.create({
      title: title.trim(),
      description: description.trim(),
      type,
      category: category.trim(),
      location: location.trim(),
      eventDate: new Date(year, month - 1, day),
      status: 'actif',
      returnedAt: null,
    });

    return res.status(201).json(item);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    console.error('Erreur POST /api/items :', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
}

module.exports = { createItem };