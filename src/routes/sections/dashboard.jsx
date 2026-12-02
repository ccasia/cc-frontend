import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router-dom';

import DashboardLayout from 'src/layouts/dashboard';
import { AuthGuard, RoleBasedGuard } from 'src/auth/guard';

import { BootRelease, LoadingScreen } from 'src/components/loading-screen';

// Import the client dashboard directly without lazy loading to avoid issues
import ClientHomeRoute from '../../sections/client/home';

// ----------------------------------------------------------------------

const IndexPage = lazy(() => import('src/pages/dashboard/one'));
const ProfilePage = lazy(() => import('src/pages/dashboard/profile'));
const ManagersPage = lazy(() => import('src/pages/dashboard/admin'));
const CreatorList = lazy(() => import('src/pages/dashboard/creator/list'));
const CreatorMediaKit = lazy(() => import('src/pages/dashboard/creator/mediaKit'));
const ClientMediaKit = lazy(() => import('src/pages/dashboard/client/mediaKit'));
const MeditKitsCards = lazy(() => import('src/pages/dashboard/creator/mediaKitCards'));
const InvoiceCreator = lazy(() => import('src/pages/dashboard/creator/invoice'));
const CreatorInbox = lazy(() => import('src/pages/dashboard/creator/inbox'));

// APP
const KanbanPage = lazy(() => import('src/pages/dashboard/kanban'));

// Loaded on their own routes only, so they are not in every dashboard page's startup code.
const ChatView = lazy(() =>
  import('src/sections/chat/view').then((module) => ({ default: module.ChatView }))
);
const CalendarView = lazy(() =>
  import('src/sections/calendar/view').then((module) => ({ default: module.CalendarView }))
);
const ReportingView = lazy(() => import('src/sections/report/view/reporting-view'));

// Analytics
const AnalyticsView = lazy(() => import('src/sections/analytics/view/analytic-view-v2'));

// Campaign
const ManageCampaign = lazy(() => import('src/pages/dashboard/campaign/manageCampaign'));
const CreateCampaign = lazy(() => import('src/pages/dashboard/campaign/createCampaign'));
const CampaignSetting = lazy(() => import('src/pages/dashboard/campaign/setting'));
const CampaignDetails = lazy(() => import('src/pages/dashboard/campaign/details'));
const ViewCampaign = lazy(() => import('src/pages/dashboard/campaign/campaign-view'));
const CampaignDrafts = lazy(() => import('src/pages/dashboard/campaign/campaign-drafts'));
const AdminCampaignDetail = lazy(
  () => import('src/pages/dashboard/campaign/admin/campaign-details')
);
const AdminCamapaignView = lazy(
  () => import('src/pages/dashboard/campaign/admin/campaign-detail-manage')
);
const PostingLinkCSMView = lazy(
  () => import('src/pages/dashboard/campaign/admin/posting-link-csm')
);
const PostingLinkSuperadminView = lazy(
  () => import('src/pages/dashboard/campaign/admin/posting-link-superadmin')
);
const AdminEditCampaignView = lazy(
  () => import('src/pages/dashboard/campaign/admin/campaign-edit-view')
);
// const DraftCampaignList = lazy(() => import('src/pages/dashboard/campaign/draftList'));
// const DraftCampaignDetail = lazy(() => import('src/pages/dashboard/campaign/draftDetail'));
const CampaignBriefList = lazy(() => import('src/pages/dashboard/campaign/briefList'));
const CampaignBriefDetail = lazy(() => import('src/pages/dashboard/campaign/briefDetail'));
const CampaignPitchDetail = lazy(
  () => import('src/pages/dashboard/campaign/admin/pitch/campaign-pitch-detail')
);
const CreatorManageCampaign = lazy(
  () => import('src/pages/dashboard/campaign/creator/manage-campaign')
);
const CampaignManageCreatorView = lazy(
  () => import('src/pages/dashboard/campaign/admin/creator/campaign-manage-creator')
);
const CampaignDetailPitchSmall = lazy(
  () => import('src/pages/dashboard/campaign/admin/pitch/campaign-pitch-content-small')
);
const ManageCampaignDetailView = lazy(
  () => import('src/pages/dashboard/campaign/creator/manage-campaign-detail')
);

// Brand & Company
const BrandManage = lazy(() => import('src/pages/dashboard/brand/manageBrand'));
const BrandCreate = lazy(() => import('src/pages/dashboard/brand/createBrand'));
const BrandDiscover = lazy(() => import('src/pages/dashboard/brand/discoverBrand'));
const CompanyDetails = lazy(() => import('src/pages/dashboard/brand/company-details'));
const CompanyEdit = lazy(() => import('src/pages/dashboard/brand/company-edit'));
const BrandDetails = lazy(() => import('src/pages/dashboard/brand/brand-details'));
const BrandEdit = lazy(() => import('src/pages/dashboard/brand/brand-edit'));

// Landing Page temporary
const CreatorLists = lazy(() => import('src/pages/dashboard/landing/creator'));
const BrandLists = lazy(() => import('src/pages/dashboard/landing/brand'));

// Finance
const CampaignPage = lazy(() => import('src/pages/dashboard/finance/invoice'));
const FinanceDiscover = lazy(() => import('src/pages/dashboard/finance/discover'));
const CreatorSelection = lazy(() => import('src/pages/dashboard/finance/creatorList'));
const InvoicePage = lazy(() => import('src/pages/dashboard/finance/invoiceDetails'));
const CreateInvoice = lazy(() => import('src/pages/dashboard/finance/createInvoice'));

const AdminTaskPage = lazy(() => import('src/pages/dashboard/admin/tasks'));

// Performance report
const Report = lazy(() => import('src/pages/dashboard/report/report'));

// Creator Discovery Tool
const DiscoveryTool = lazy(() => import('src/pages/dashboard/discovery-tool/discovery-tool'));

// Sourcing Tool (Meta Creator Marketplace)
const SourcingTool = lazy(() => import('src/pages/dashboard/sourcing-tool/sourcing-tool'));

// Client Demo Campaigns
const DemoCampaigns = lazy(() => import('src/pages/dashboard/demo-campaigns/demo-campaigns'));
const DemoCampaignDetails = lazy(
  () => import('src/pages/dashboard/demo-campaigns/demo-campaign-details')
);

// Roles
const Roles = lazy(() => import('src/pages/dashboard/roles/roles'));
const ManageRole = lazy(() => import('src/pages/dashboard/roles/manage-role'));

// Template Temp
const Template = lazy(() => import('src/pages/dashboard/template/view'));

const Overview = lazy(() => import('src/pages/dashboard/creator/overview'));

const InvoiceDetail = lazy(() => import('src/pages/dashboard/creator/invoice-details'));

// import the packages pages
const Packages = lazy(() => import('src/pages/dashboard/packages/packages'));

// Credit Tier
const CreditTier = lazy(() => import('src/pages/dashboard/credit-tier/credit-tier'));
// Videos of the Month
const VideoOfTheMonth = lazy(
  () => import('src/pages/dashboard/video-of-the-month/video-of-the-month')
);
// Find Cipta — one-time treasure hunt event (superadmin only)
const FindCipta = lazy(() => import('src/pages/dashboard/treasure-hunts/find-cipta'));

// Feedback
const Feedback = lazy(() => import('src/pages/dashboard/feedback/feedback'));

// Release Notes
const ReleaseNotes = lazy(() => import('src/pages/dashboard/release-notes'));

// Mobile app version policy (superadmin only)
const AppVersions = lazy(() => import('src/pages/dashboard/app-versions'));

// Mobile View
const MobileModalView = lazy(
  () => import('src/sections/campaign/discover/creator/mobile-modal-view')
);

// Creator Profile
const CreatorProfile = lazy(() => import('src/pages/dashboard/creator/profile'));

// FAQ
const FaqPage = lazy(() => import('src/pages/faq'));

// Report AI Configuration Page
const ReportAiConfiguration = lazy(() => import('src/pages/dashboard/report-ai-configuration'));
const InsightOcr = lazy(() => import('src/pages/dashboard/insight-ocr'));

// ----------------------------------------------------------------------

export const dashboardRoutes = [
  {
    path: 'dashboard',
    element: (
      <AuthGuard>
        <DashboardLayout>
          <Suspense fallback={<LoadingScreen />}>
            <Outlet />
            <BootRelease />
          </Suspense>
        </DashboardLayout>
      </AuthGuard>
    ),
    children: [
      { element: <IndexPage />, index: true },
      {
        path: 'client',
        element: (
          <RoleBasedGuard roles={['admin', 'client']} hasContent>
            <ClientHomeRoute />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'admins',
        element: (
          <RoleBasedGuard roles={['superadmin', 'admin']} hasContent>
            <ManagersPage />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'user',
        children: [
          { element: <ProfilePage />, index: true },
          { path: 'profile', element: <ProfilePage /> },
          { path: 'profile/:section', element: <ProfilePage /> },
        ],
      },
      // For admin/superadmin
      // dashboard/creator
      {
        path: 'creator',
        children: [
          {
            element: (
              <RoleBasedGuard
                roles={['superadmin', 'admin', 'CSL', 'sales_and_marketing']}
                hasContent
              >
                <CreatorList />
              </RoleBasedGuard>
            ),
            index: true,
          },
          {
            path: 'lists',
            element: (
              <RoleBasedGuard
                roles={['superadmin', 'admin', 'CSL', 'sales_and_marketing']}
                hasContent
              >
                <CreatorList />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'media-kits',
            children: [
              {
                element: (
                  <RoleBasedGuard roles={['superadmin', 'admin', 'sales_and_marketing']} hasContent>
                    <MeditKitsCards />
                  </RoleBasedGuard>
                ),
                index: true,
              },
              {
                path: ':id',
                element: (
                  <RoleBasedGuard roles={['superadmin', 'admin', 'sales_and_marketing']} hasContent>
                    <CreatorMediaKit />
                  </RoleBasedGuard>
                ),
              },
            ],
          },
          {
            path: 'profile/:id',
            element: (
              <RoleBasedGuard roles={['superadmin', 'admin', 'sales_and_marketing']} hasContent>
                <CreatorProfile />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      {
        path: 'tasks',
        element: (
          <RoleBasedGuard roles={['superadmin', 'admin']} hasContent>
            <AdminTaskPage />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'report',
        children: [
          {
            element: <Report />,
            index: true,
          },
          {
            path: 'view',
            element: <ReportingView />,
          },
        ],
      },
      {
        path: 'discovery-tool',
        children: [
          {
            element: (
              <RoleBasedGuard roles={['superadmin', 'god', 'client_demo', 'admin']} hasContent>
                <DiscoveryTool />
              </RoleBasedGuard>
            ),
            index: true,
          },
        ],
      },
      {
        path: 'sourcing-tool',
        children: [
          {
            element: (
              <RoleBasedGuard roles={['superadmin', 'god', 'admin']} hasContent>
                <SourcingTool />
              </RoleBasedGuard>
            ),
            index: true,
          },
        ],
      },
      {
        path: 'demo-campaigns',
        children: [
          {
            element: (
              <RoleBasedGuard roles={['superadmin', 'god', 'client_demo']} hasContent>
                <DemoCampaigns />
              </RoleBasedGuard>
            ),
            index: true,
          },
          {
            path: ':id',
            element: (
              <RoleBasedGuard roles={['superadmin', 'god', 'client_demo']} hasContent>
                <DemoCampaignDetails />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      // For Finance
      {
        path: 'finance',
        element: (
          <RoleBasedGuard roles={['admin']} hasContent>
            <FinanceDiscover />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'invoice',
        children: [
          {
            element: (
              <RoleBasedGuard roles={['admin', 'superadmin', 'god', 'advanced']} hasContent>
                <CampaignPage />
              </RoleBasedGuard>
            ),
            index: true,
          },
          {
            path: 'create/:id',
            element: (
              <RoleBasedGuard roles={['admin', 'superadmin']} hasContent>
                <CreateInvoice />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'creator-list/:id',
            element: (
              <RoleBasedGuard roles={['admin', 'superadmin']} hasContent>
                <CreatorSelection />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'detail/:id',
            element: (
              <RoleBasedGuard roles={['admin', 'superadmin', 'creator']} hasContent>
                <InvoicePage />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      {
        path: 'mediakit',
        children: [
          {
            element: (
              <RoleBasedGuard roles={['creator']} hasContent>
                <CreatorMediaKit />
              </RoleBasedGuard>
            ),
            index: true,
          },
          {
            path: 'client/:id',
            element: (
              <RoleBasedGuard roles={['client', 'admin', 'superadmin', 'client_demo']} hasContent>
                <ClientMediaKit />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      {
        path: 'landing',
        children: [
          {
            path: 'creator',
            element: <CreatorLists />,
          },
          {
            path: 'brand',
            element: <BrandLists />,
          },
        ],
      },
      {
        path: 'company',
        children: [
          {
            element: <BrandDiscover />,
            index: true,
          },
          {
            path: 'discover',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                <BrandDiscover />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'create',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                <BrandCreate />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'manage',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                <BrandManage />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'edit/:id',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                <CompanyEdit />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'details/:id',
            element: <CompanyDetails />,
          },
          {
            path: 'brand',
            children: [
              {
                index: true,
                element: <BrandDetails />,
              },
              {
                path: ':id',
                element: <BrandDetails />,
              },
              {
                path: 'edit/:id',
                element: <BrandEdit />,
              },
            ],
          },
        ],
      },
      {
        path: 'campaign',
        children: [
          {
            index: true,
            element: (
              <RoleBasedGuard
                hasContent
                roles={['admin', 'superadmin', 'creator', 'Client', 'client']}
              >
                <ViewCampaign />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'manage',
            children: [
              {
                index: true,
                element: (
                  <RoleBasedGuard hasContent roles={['admin', 'superadmin']}>
                    <ManageCampaign />
                  </RoleBasedGuard>
                ),
              },
              {
                path: ':id',
                element: (
                  <RoleBasedGuard hasContent roles={['admin', 'superadmin']}>
                    <AdminCamapaignView />
                  </RoleBasedGuard>
                ),
              },
              {
                path: ':id/posting-link/csm',
                element: (
                  <RoleBasedGuard hasContent roles={['admin']}>
                    <PostingLinkCSMView />
                  </RoleBasedGuard>
                ),
              },
              {
                path: ':id/posting-link/superadmin',
                element: (
                  <RoleBasedGuard hasContent roles={['superadmin']}>
                    <PostingLinkSuperadminView />
                  </RoleBasedGuard>
                ),
              },
              {
                path: 'edit/:id',
                element: (
                  <RoleBasedGuard hasContent roles={['admin', 'superadmin']}>
                    <AdminEditCampaignView />
                  </RoleBasedGuard>
                ),
              },
            ],
          },
          {
            path: 'create',
            element: (
              <RoleBasedGuard hasContent roles={['admin', 'superadmin', 'Client', 'client']}>
                <CreateCampaign />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'drafts',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                <CampaignDrafts />
              </RoleBasedGuard>
            ),
          },
          // {
          //   path: 'drafts',
          //   children: [
          //     {
          //       index: true,
          //       element: (
          //         <RoleBasedGuard hasContent roles={['superadmin', 'BD', 'god', 'admin', 'sales_and_marketing']}>
          //           <DraftCampaignList />
          //         </RoleBasedGuard>
          //       ),
          //     },
          //     {
          //       path: ':id',
          //       element: (
          //         <RoleBasedGuard hasContent roles={['superadmin', 'BD', 'god', 'admin', 'sales_and_marketing']}>
          //           <DraftCampaignDetail />
          //         </RoleBasedGuard>
          //       ),
          //     },
          //   ],
          // },
          {
            path: 'briefs',
            children: [
              {
                index: true,
                element: (
                  <RoleBasedGuard
                    hasContent
                    roles={[
                      'superadmin',
                      'BD',
                      'god',
                      'admin',
                      'sales_and_marketing',
                      'CSM',
                      'CSL',
                    ]}
                  >
                    <CampaignBriefList />
                  </RoleBasedGuard>
                ),
              },
              {
                path: ':id',
                element: (
                  <RoleBasedGuard
                    hasContent
                    roles={[
                      'superadmin',
                      'BD',
                      'god',
                      'admin',
                      'sales_and_marketing',
                      'CSM',
                      'CSL',
                    ]}
                  >
                    <CampaignBriefDetail />
                  </RoleBasedGuard>
                ),
              },
            ],
          },
          {
            path: 'discover',
            children: [
              {
                index: true,
                element: (
                  <RoleBasedGuard
                    hasContent
                    roles={['admin', 'superadmin', 'creator', 'Client', 'client']}
                  >
                    <ViewCampaign />
                  </RoleBasedGuard>
                ),
              },
              {
                path: 'detail/:id',
                children: [
                  {
                    index: true,
                    element: (
                      <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                        <AdminCampaignDetail />
                      </RoleBasedGuard>
                    ),
                  },
                  {
                    path: 'creator/:creatorId',
                    element: (
                      <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                        <CampaignManageCreatorView />
                      </RoleBasedGuard>
                    ),
                  },
                  {
                    path: 'pitch/:pitchId',
                    element: (
                      <RoleBasedGuard hasContent roles={['superadmin', 'admin']}>
                        <CampaignDetailPitchSmall />
                      </RoleBasedGuard>
                    ),
                  },
                ],
              },
            ],
          },
          {
            path: 'settings',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'CSL']}>
                <CampaignSetting />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'details/:id',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'admin', 'Client', 'client']}>
                <CampaignDetails />
              </RoleBasedGuard>
            ),
          },
          {
            path: 'pitch/:id',
            element: (
              <RoleBasedGuard hasContent roles={['superadmin', 'Client', 'client']}>
                <CampaignPitchDetail />
              </RoleBasedGuard>
            ),
          },
          // For creator path
          {
            path: 'VUquQR/HJUboKDBwJi71KQ==/manage',
            children: [
              {
                index: true,
                element: (
                  <RoleBasedGuard hasContent roles={['creator']}>
                    <CreatorManageCampaign />
                  </RoleBasedGuard>
                ),
              },
              {
                path: 'detail/:id',
                element: (
                  <RoleBasedGuard hasContent roles={['creator']}>
                    <ManageCampaignDetailView />
                  </RoleBasedGuard>
                ),
              },
            ],
          },
          {
            path: 'VUquQR/HJUboKDBwJi71KQ==/discover/:id',
            element: (
              <RoleBasedGuard hasContent roles={['creator']}>
                <MobileModalView />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      {
        path: 'calendar',
        element: <CalendarView />,
      },
      {
        path: 'analytics',
        element: (
          <RoleBasedGuard hasContent roles={['superadmin', 'god', 'CSL', 'sales_and_marketing']}>
            <AnalyticsView />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'chat',
        children: [
          {
            path: '',
            element: <ChatView />,
          },
          {
            path: 'thread/:id',
            element: <ChatView />,
          },
        ],
      },
      {
        path: 'inbox',
        element: (
          <RoleBasedGuard roles={['creator']} hasContent>
            <CreatorInbox />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'invoiceCreator',
        children: [
          {
            index: true,
            element: (
              <RoleBasedGuard roles={['creator', 'admin']} hasContent>
                <InvoiceCreator />
              </RoleBasedGuard>
            ),
          },
          {
            path: ':invoiceId',
            element: (
              <RoleBasedGuard roles={['creator', 'admin']} hasContent>
                <InvoiceDetail />
              </RoleBasedGuard>
            ),
          },
        ],
      },
      { path: 'kanban', element: <KanbanPage /> },
      {
        path: 'roles',
        children: [
          {
            element: <Roles />,
            index: true,
          },
          {
            path: 'manage/:id',
            element: <ManageRole />,
          },
        ],
      },
      {
        path: 'packages',
        element: <Packages />,
      },
      {
        path: 'credit-tier',
        element: (
          <RoleBasedGuard roles={['superadmin', 'god', 'sales_and_marketing']} hasContent>
            <CreditTier />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'video-of-the-month',
        element: (
          <RoleBasedGuard roles={['superadmin', 'god', 'sales_and_marketing']} hasContent>
            <VideoOfTheMonth />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'treasure-hunts',
        element: (
          <RoleBasedGuard roles={['superadmin']} hasContent>
            <FindCipta />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'feedback',
        element: (
          <RoleBasedGuard roles={['superadmin', 'god']} hasContent>
            <Feedback />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'release-notes',
        element: (
          <RoleBasedGuard roles={['superadmin']} hasContent>
            <ReleaseNotes />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'app-versions',
        element: (
          <RoleBasedGuard roles={['superadmin']} hasContent>
            <AppVersions />
          </RoleBasedGuard>
        ),
      },
      {
        path: 'template',
        element: <Template />,
      },
      {
        path: 'overview',
        element: <Overview />,
      },
      {
        path: 'faq',
        element: <FaqPage />,
      },
      {
        path: 'report-ai',
        element: <ReportAiConfiguration />,
      },
      {
        path: 'insight-ocr',
        element: (
          <RoleBasedGuard roles={['superadmin', 'god']} hasContent>
            <InsightOcr />
          </RoleBasedGuard>
        ),
      },
    ],
  },
];
