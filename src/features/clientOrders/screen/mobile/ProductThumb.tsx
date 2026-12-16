import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { Image as ExpoImage } from 'expo-image';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppSurfaceTheme } from '@/components/ui/appSurfaceTokens';
import { loadedProductImageUris, failedProductImageUris } from '../../lib/productImageCache';

import { useProductThumbnail } from '../../lib/useProductThumbnail';

export const PickerPhotoPause = React.createContext(false);

type ThumbProps = {
  item: any;
  style: any;
  iconSize: number;
  iconColor?: string;
  onPress?: (cachedUri?: string) => void;
};

export function ProductThumb(props: ThumbProps) {
  const paused = React.useContext(PickerPhotoPause);
  // A new price can arrive while scrolling. The gallery must use the latest
  // product even if its thumbnail has not needed another render.
  const press = React.useRef(props.onPress);
  React.useLayoutEffect(() => { press.current = props.onPress; }, [props.onPress]);
  const open = React.useCallback((uri?: string) => press.current?.(uri), []);
  return <ThumbGate {...props} paused={paused} onPress={props.onPress ? open : undefined} />;
}

const ThumbGate = React.memo(function ThumbGate({paused, ...props}: ThumbProps & {paused: boolean}) {
  // A recycled cell skips both native image loading and offline cache probes.
  if (paused) return <EmptyFrame style={props.style} iconSize={props.iconSize} iconColor={props.iconColor} />;
  return <ActiveThumb {...props} />;
}, (prev, next) => {
  if (prev.style !== next.style || prev.iconSize !== next.iconSize || prev.iconColor !== next.iconColor ||
      prev.onPress !== next.onPress) return false;
  if (prev.paused) return next.paused;
  // Preserve mounted images during a fling, never a different product's photo.
  if (prev.item === next.item) return true;
  const guid = next.item?.productGuid || next.item?.guid;
  return next.paused && !!guid && guid === (prev.item?.productGuid || prev.item?.guid)
    && prev.item.imageHash === next.item.imageHash;
});

function EmptyFrame({style, iconSize, iconColor}: Pick<ThumbProps, 'style' | 'iconSize' | 'iconColor'>) {
  const colors = useAppSurfaceTheme();
  return <View style={[styles.productImageFrame, {backgroundColor: colors.panel}, style]}>
    <Placeholder size={iconSize} color={iconColor ?? colors.muted} />
  </View>;
}

function ActiveThumb({item, style, iconSize, iconColor, onPress}: ThumbProps) {
  const colors = useAppSurfaceTheme();
  const frameStyle = [styles.productImageFrame, { backgroundColor: colors.panel }, style];
  const { imageUri, imageCacheKey, cachedUri, remember, forgetPath } = useProductThumbnail(item);
  // Preview URLs can point at full-size photos. Keep only real thumbnails
  // in the native memory cache and downsample fallbacks to the view size.
  const previewOnly = !!imageUri && (imageUri === item.imagePreviewUrl || imageUri === item.imageUrl
    || !!item.images?.some?.((image: any) => image?.previewUrl === imageUri && !image.thumbUrl));
  const content = imageUri ? (
    <ThumbnailImage imageUri={imageUri} imageCacheKey={imageCacheKey || imageUri} cachedUri={cachedUri}
      previewOnly={previewOnly} remember={remember} forgetPath={forgetPath}
      iconSize={iconSize} iconColor={iconColor ?? colors.muted} />
  ) : <Placeholder size={iconSize} color={iconColor ?? colors.muted} />;

  if (!onPress || !imageUri) {
    return <View style={frameStyle}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel="Открыть изображение товара"
      onPress={(event) => {
        event.stopPropagation?.();
        onPress(cachedUri);
      }}
      style={({ pressed }) => [frameStyle, pressed && styles.productImagePressed]}
    >
      {content}
    </Pressable>
  );
}

const Placeholder = React.memo(function Placeholder({size, color}: {size: number; color: string}) {
  return <View style={styles.productImagePlaceholderFill}>
    <MaterialCommunityIcons name="image-outline" size={size} color={color} />
  </View>;
});

// Keep timers out of empty cells. Replacing prices, quantities or tap handlers
// must not cause the same native image to start loading again.
const ThumbnailImage = React.memo(function ThumbnailImage({
  imageUri, imageCacheKey, cachedUri, previewOnly, remember, forgetPath, iconSize, iconColor,
}: {
  imageUri: string; imageCacheKey: string; cachedUri?: string; previewOnly: boolean;
  remember: () => void; forgetPath: () => void; iconSize: number; iconColor: string;
}) {
  const colors = useAppSurfaceTheme();
  // Never retain data URLs in global hints. A renewed URL can be used right
  // away even if an expired signed URL for the same content failed.
  const successKey = imageCacheKey.length <= 512 && !imageCacheKey.startsWith('data:') ? imageCacheKey : null;
  const failureKey = !cachedUri && imageUri.length <= 512 && !imageUri.startsWith('data:') ? imageUri : null;
  const imageSource = React.useMemo(() => ({ uri: imageUri, cacheKey: imageCacheKey }), [imageCacheKey, imageUri]);
  // Keep callbacks from a recycled row tied to the source they belong to.
  const [imageState, setImageState] = React.useState<{source: typeof imageSource; failed: boolean; loading: boolean} | null>(null);
  const current = imageState?.source === imageSource ? imageState : null;
  const loading = current?.loading ?? false;
  const failed = current?.failed ?? (!!failureKey && failedProductImageUris.has(failureKey));
  const activeSource = React.useRef<typeof imageSource | null>(imageSource);
  React.useLayoutEffect(() => {
    activeSource.current = imageSource;
    return () => { activeSource.current = null; };
  }, [imageSource]);
  const loadingDelay = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearDelay = React.useCallback(() => {
    if (loadingDelay.current !== null) clearTimeout(loadingDelay.current);
    loadingDelay.current = null;
  }, []);
  React.useLayoutEffect(() => {
    if ((successKey && loadedProductImageUris.has(successKey)) || (failureKey && failedProductImageUris.has(failureKey))) return;
    // Let the native request hit its own cache. No second bridge/disk lookup.
    loadingDelay.current = setTimeout(() => setImageState({source: imageSource, loading: true, failed: false}), 180);
    return clearDelay;
  }, [clearDelay, successKey, failureKey, imageSource]);

  const handleImageLoaded = React.useCallback(() => {
    if (activeSource.current !== imageSource) return;
    clearDelay();
    if (successKey) loadedProductImageUris.add(successKey);
    if (failureKey) failedProductImageUris.delete(failureKey);
    remember();
    setImageState(null);
  }, [clearDelay, successKey, failureKey, imageSource, remember]);

  const handleImageError = React.useCallback(() => {
    if (activeSource.current !== imageSource) return;
    clearDelay();
    forgetPath();
    if (failureKey) failedProductImageUris.add(failureKey);
    if (successKey) loadedProductImageUris.delete(successKey);
    setImageState({source: imageSource, loading: false, failed: true});
  }, [clearDelay, forgetPath, failureKey, successKey, imageSource]);

  React.useEffect(() => {
    if (!loading || failed) return;
    const timer = setTimeout(handleImageError, 12000);
    return () => clearTimeout(timer);
  }, [failed, handleImageError, loading]);

  return (
    <>
      {!failed ? (
        <ExpoImage
          source={imageSource}
          style={styles.productImageObject}
          contentFit="contain"
          allowDownscaling
          cachePolicy={cachedUri ? 'memory' : previewOnly ? 'disk' : 'memory-disk'}
          recyclingKey={imageCacheKey}
          onLoad={handleImageLoaded}
          onError={handleImageError}
        />
      ) : (
        <Placeholder size={iconSize} color={iconColor} />
      )}
      {loading && !failed ? (
        <View pointerEvents="none" style={styles.productImageLoadingOverlay}>
          <ActivityIndicator size={iconSize >= 40 ? 22 : 16} color={colors.accentText} />
        </View>
      ) : null}
    </>
  );
});

const styles = StyleSheet.create({
  productImageFrame: { position: 'relative', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  productImageObject: { ...StyleSheet.absoluteFill },
  productImagePlaceholderFill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  productImageLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(248, 250, 252, 0.74)',
  },
  productImagePressed: { opacity: 0.82 },
});
