const router = require('express').Router();
const auth = require('../middleware/auth');
const controller = require('../controllers/taskController');
const { uploadTaskPhoto } = require('../config/upload');

router.use(auth);
router.route('/').get(controller.list).post(controller.create);
router.route('/:id').get(controller.detail).put(controller.update).delete(controller.remove);
router.route('/:id/photo').get(controller.getPhoto).post(controller.loadOwnedTask, uploadTaskPhoto, controller.uploadPhoto);

module.exports = router;
