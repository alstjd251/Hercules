// server/src/routes/run.routes.js
import { Router } from 'express';
import {
  listRuns,
  postRunState,
  getRun,
  getClearRecords,
} from '../controllers/run.controller.js';

const router = Router();

router.get('/', listRuns);
router.post('/', postRunState);
router.get('/records', getClearRecords);
router.get('/:id', getRun);

export default router;