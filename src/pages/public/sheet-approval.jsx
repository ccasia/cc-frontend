import { Helmet } from 'react-helmet-async';

import SheetApprovalView from 'src/sections/sheet-approval/sheet-approval-view';

export default function SheetApprovalPage() {
  return (
    <>
      <Helmet>
        <title>Creator Approval</title>
      </Helmet>
      <SheetApprovalView />
    </>
  );
}
