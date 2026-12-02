import { Helmet } from 'react-helmet-async';

import SourcingToolView from 'src/sections/sourcing-tool/view/sourcing-tool-view';

export default function Page() {
  return (
    <>
      <Helmet>
        <title>Sourcing Tool</title>
      </Helmet>

      <SourcingToolView />
    </>
  );
}
