import express, { Router } from 'express';
import { createCatalogController } from '../controllers/catalog.controller.js';
import { createAdminController } from '../controllers/admin.controller.js';
import { createAdminAuthController } from '../controllers/admin-auth.controller.js';
import { requireAdminAuth } from '../middleware/requireAdminAuth.js';
import { verifyOrigin } from '../middleware/verifyOrigin.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { createMongoRateLimiter } from '../middleware/mongoRateLimit.js';
import { createAdminUploadController } from '../controllers/admin-upload.controller.js';
import { createStagingRegistrationInvitationController } from '../controllers/staging-registration-invitation.controller.js';
import { normalizeAdminUsername } from '../utils/credentials.js';

export function createAdminRoutes({
  UserModel,
  OrderModel,
  RefundModel,
  privateStorageDir,
  PurchasedAccessModel,
  ProductAccessRevocationModel,
  CourseProgressModel,
  RegistrationVerificationChallengeModel,
  PasswordResetRateLimitModel,
  passwordResetRateLimitSecret,
  stagingRestrictedRegistrationEnabled = false,
  stagingRegistrationInvitationTtlMinutes = 120,
  stagingRegistrationNow,
  ...catalogModels
}) {
  const router = Router();
  const controller = createCatalogController({ ...catalogModels, OrderModel, PurchasedAccessModel });
  const adminController = createAdminController({ UserModel, OrderModel, RefundModel, PurchasedAccessModel, ProductAccessRevocationModel, CourseProgressModel, ...catalogModels });
  const adminAuth = createAdminAuthController({ UserModel });
  const uploads = createAdminUploadController({ privateStorageDir });
  const registrationInvitations = createStagingRegistrationInvitationController({
    UserModel,
    ChallengeModel: RegistrationVerificationChallengeModel,
    enabled: stagingRestrictedRegistrationEnabled,
    ttlMinutes: stagingRegistrationInvitationTtlMinutes,
    now: stagingRegistrationNow,
  });
  router.use(createRateLimiter({ windowMs: 60 * 1000, max: 300 }));
  const adminLoginIpLimiter = createMongoRateLimiter({
    RateLimitModel: PasswordResetRateLimitModel,
    secret: passwordResetRateLimitSecret,
    scope: 'admin-login-ip',
    windowMs: 15 * 60 * 1000,
    max: 5,
    unavailableMessage: 'Administrator sign-in is temporarily unavailable.',
  });
  const adminLoginAccountLimiter = createMongoRateLimiter({
    RateLimitModel: PasswordResetRateLimitModel,
    secret: passwordResetRateLimitSecret,
    scope: 'admin-login-account',
    keyResolver: (request) => normalizeAdminUsername(request.body?.username),
    windowMs: 15 * 60 * 1000,
    max: 5,
    unavailableMessage: 'Administrator sign-in is temporarily unavailable.',
  });
  router.post('/login', verifyOrigin, adminLoginIpLimiter, adminLoginAccountLimiter, adminAuth.login);
  router.post('/logout', verifyOrigin, adminAuth.logout);
  router.use(requireAdminAuth({ UserModel }));
  const stagingInvitationsUnavailable = (_request, response, next) => stagingRestrictedRegistrationEnabled
    ? next()
    : response.status(404).json({ message: 'The requested admin resource was not found.' });
  const invitationWriteLimiter = createMongoRateLimiter({
    RateLimitModel: PasswordResetRateLimitModel,
    secret: passwordResetRateLimitSecret,
    scope: 'staging-invitation-write',
    windowMs: 60 * 60 * 1000,
    max: 10,
    unavailableMessage: 'Invitation management is temporarily unavailable.',
  });
  router.get('/staging-registration-invitations', stagingInvitationsUnavailable, registrationInvitations.list);
  router.post('/staging-registration-invitations', stagingInvitationsUnavailable, verifyOrigin, invitationWriteLimiter, registrationInvitations.issue);
  router.delete('/staging-registration-invitations/:invitationId', stagingInvitationsUnavailable, verifyOrigin, invitationWriteLimiter, registrationInvitations.revoke);
  router.post('/uploads/pdf', verifyOrigin, createRateLimiter({ windowMs: 60 * 1000, max: 10 }), express.raw({ type: 'application/pdf', limit: '50mb' }), uploads.uploadPdf);
  router.get('/me', adminAuth.profile);
  router.post('/password', verifyOrigin, createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 }), adminAuth.changePassword);
  router.get('/overview', adminController.overview);
  router.get('/academic-programmes', adminController.academicProgrammes);
  router.get('/academic-semesters', adminController.academicSemesters);
  router.get('/products', adminController.products);
  router.get('/exams', adminController.exams);
  router.get('/subjects', adminController.subjects);
  router.get('/chapters', adminController.chapters);
  router.get('/topics', adminController.topics);
  router.get('/courses', adminController.courses);
  router.get('/question-banks', adminController.questionBanks);
  router.get('/mock-tests', adminController.mockTests);
  router.get('/orders', adminController.orders);
  router.post('/orders/:orderId/refund-review', verifyOrigin, adminController.reviewPartialRefund);
  router.get('/students', adminController.students);
  router.post('/academic-programmes', verifyOrigin, controller.admin.createAcademicProgramme);
  router.patch('/academic-programmes/:id', verifyOrigin, controller.admin.updateAcademicProgramme);
  router.post('/academic-semesters', verifyOrigin, controller.admin.createAcademicSemester);
  router.patch('/academic-semesters/:id', verifyOrigin, controller.admin.updateAcademicSemester);
  router.post('/exams', verifyOrigin, controller.admin.createExam);
  router.patch('/exams/:id', verifyOrigin, controller.admin.updateExam);
  router.post('/subjects', verifyOrigin, controller.admin.createSubject);
  router.patch('/subjects/:id', verifyOrigin, controller.admin.updateSubject);
  router.delete('/subjects/:id', verifyOrigin, controller.admin.deleteSubject);
  router.post('/chapters', verifyOrigin, controller.admin.createChapter);
  router.patch('/chapters/:id', verifyOrigin, controller.admin.updateChapter);
  router.delete('/chapters/:id', verifyOrigin, controller.admin.deleteChapter);
  router.post('/topics', verifyOrigin, controller.admin.createTopic);
  router.patch('/topics/:id', verifyOrigin, controller.admin.updateTopic);
  router.delete('/topics/:id', verifyOrigin, controller.admin.deleteTopic);
  router.post('/products', verifyOrigin, controller.admin.createProduct);
  router.patch('/products/:id', verifyOrigin, controller.admin.updateProduct);
  router.patch('/products/:id/verification', verifyOrigin, controller.admin.setProductVerification);
  router.delete('/products/:id', verifyOrigin, controller.admin.deleteProduct);
  router.post('/courses', verifyOrigin, controller.admin.createCourse);
  router.patch('/courses/:id', verifyOrigin, controller.admin.updateCourse);
  router.post('/question-banks', verifyOrigin, controller.admin.createQuestionBank);
  router.patch('/question-banks/:id', verifyOrigin, controller.admin.updateQuestionBank);
  router.post('/mock-tests', verifyOrigin, controller.admin.createMockTest);
  router.patch('/mock-tests/:id', verifyOrigin, controller.admin.updateMockTest);
  return router;
}

export default createAdminRoutes;
