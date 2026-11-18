import { Router } from 'express';
import { query } from '../db';
import { HttpError } from '../errors';
import { businessSchema, uuid } from '../schemas';

export const businessRouter = Router();
const COLS = 'id, name, type, audience, platform, created_at AS "createdAt"';

businessRouter.get('/', async (req, res) => {
  const r = await query(`SELECT ${COLS} FROM businesses WHERE user_id = $1 ORDER BY created_at DESC`, [req.user!.id]);
  res.json(r.rows);
});

businessRouter.post('/', async (req, res) => {
  const b = businessSchema.parse(req.body);
  const r = await query(`INSERT INTO businesses (user_id, name, type, audience, platform) VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`,
    [req.user!.id, b.name, b.type, b.audience, b.platform]);
  res.status(201).json(r.rows[0]);
});

businessRouter.put('/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const b = businessSchema.parse(req.body);
  const r = await query(`UPDATE businesses SET name=$1, type=$2, audience=$3, platform=$4 WHERE id=$5 AND user_id=$6 RETURNING ${COLS}`,
    [b.name, b.type, b.audience, b.platform, id, req.user!.id]);
  if (!r.rows[0]) throw new HttpError(404, 'Business not found.');
  res.json(r.rows[0]);
});

businessRouter.delete('/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const r = await query('DELETE FROM businesses WHERE id=$1 AND user_id=$2', [id, req.user!.id]);
  if (!r.rowCount) throw new HttpError(404, 'Business not found.');
  res.status(204).end();
});
