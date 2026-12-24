import { Router } from 'express';
import { acceptInvite, previewInvite } from '../controllers/staffController.js';
import { optionalAuthenticate } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { acceptInvitationSchema } from '../validators/staffValidator.js';

const router = Router();

router.get('/preview', previewInvite);
router.post('/accept', optionalAuthenticate, validateBody(acceptInvitationSchema), acceptInvite);

export default router;
