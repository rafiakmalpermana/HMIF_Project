const router = require('express').Router();
const auth = require('../middleware/auth');
const controller = require('../controllers/categoryController');

router.use(auth);
router.route('/').get(controller.list).post(controller.create);
router.route('/:id').put(controller.update).delete(controller.remove);

module.exports = router;
