const express = require('express');
const cors = require('cors');
const vmController = require('./controllers/vmController');
const authController = require('./controllers/authController');

const app = express();

app.use(cors());
app.use(express.json());

// Auth Routes
app.post('/api/auth/signup', authController.signup);
app.post('/api/auth/login', authController.login);

// VM Routes
app.post('/api/vms/create', vmController.createVm);
app.get('/api/vms', vmController.getVms);
app.delete('/api/vms/:id', vmController.deleteVm);
app.put('/api/vms/:id/password', vmController.updatePassword);

// Activity Route
app.get('/api/activity/:user_id', vmController.getActivityLogs);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});
