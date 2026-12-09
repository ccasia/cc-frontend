import { Helmet } from 'react-helmet-async';

import SubmissionReviewView from 'src/sections/submission-review/view/submission-review-view';

export default function SubmissionReviewPage() {
  return (
    <>
      <Helmet>
        <title>Content Review | Cult Creative</title>
      </Helmet>
      <SubmissionReviewView />
    </>
  );
}
