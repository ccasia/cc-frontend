import PropTypes from 'prop-types';
import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';

const loadedSrcs = new Set();
const pendingSrcs = new Set();

export function preloadCampaignImages(srcs) {
  srcs.forEach((src) => {
    if (!src || loadedSrcs.has(src) || pendingSrcs.has(src)) return;
    pendingSrcs.add(src);
    const img = new window.Image();
    img.decoding = 'async';
    img.src = src;
    img
      .decode()
      .then(() => loadedSrcs.add(src))
      .catch(() => {})
      .finally(() => pendingSrcs.delete(src));
  });
}

// Cards use the small cover thumbnail when the backend has one for the current cover.
export const getCampaignCover = (campaign) =>
  campaign?.campaignBrief?.coverThumbnail || campaign?.campaignBrief?.images?.[0];

function Banner({ src, alt, onFail }) {
  const imgRef = useRef(null);
  const [wasCached] = useState(() => loadedSrcs.has(src));
  const [loaded, setLoaded] = useState(wasCached);
  const [failed, setFailed] = useState(false);

  const handleError = () => {
    if (onFail) {
      onFail();
      return;
    }
    setFailed(true);
    setLoaded(true);
  };

  useEffect(() => {
    const img = imgRef.current;
    if (!img?.complete) return;
    if (img.naturalWidth > 0) {
      loadedSrcs.add(src);
      setLoaded(true);
    } else handleError();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <>
      {!loaded && (
        <Skeleton
          variant="rectangular"
          animation="wave"
          sx={{ position: 'absolute', inset: 0, width: 1, height: 1, bgcolor: '#EBEBEB' }}
        />
      )}
      {failed ? (
        <Box sx={{ width: 1, height: 1, bgcolor: 'grey.200' }} />
      ) : (
        <Box
          component="img"
          ref={imgRef}
          src={src}
          alt={alt}
          decoding="async"
          onLoad={() => {
            loadedSrcs.add(src);
            setLoaded(true);
          }}
          onError={handleError}
          sx={{
            display: 'block',
            width: 1,
            height: 1,
            objectFit: 'cover',
            objectPosition: 'center',
            opacity: loaded ? 1 : 0,
            transition: wasCached ? 'none' : 'opacity 250ms cubic-bezier(0.23, 1, 0.32, 1)',
          }}
        />
      )}
    </>
  );
}

Banner.propTypes = {
  src: PropTypes.string,
  alt: PropTypes.string,
  onFail: PropTypes.func,
};

// Falls back to the original cover if the thumbnail can't load.
export default function CampaignBanner({ src, fallbackSrc, alt }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const shown = failedSrc === src && fallbackSrc ? fallbackSrc : src;
  const canFallBack = fallbackSrc && shown !== fallbackSrc;

  return (
    <Banner
      key={shown}
      src={shown}
      alt={alt}
      onFail={canFallBack ? () => setFailedSrc(src) : undefined}
    />
  );
}

CampaignBanner.propTypes = {
  src: PropTypes.string,
  fallbackSrc: PropTypes.string,
  alt: PropTypes.string,
};
