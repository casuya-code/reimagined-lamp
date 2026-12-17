import { Router } from 'express';
import { collabStream, collabSend } from '../controllers/collab.controller';

const router = Router();
router.get('/stream', collabStream);
router.post('/send', collabSend);
export default router;
