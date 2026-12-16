import React from 'react';
import { getClientOrderProductsBatch, getPickerImages, type ClientOrderProduct, type PickerImage } from '@/utils/clientOrdersService';
import { productThumbnailUri } from '../lib/productImageCache';
import { hasCachedProductThumbnail } from '../lib/useProductThumbnail';
import { viewportLane } from '../lib/pickerViewport';

type Query = Omit<Parameters<typeof getClientOrderProductsBatch>[0], 'productGuids'> & { userId:number };
type Token = {index:number | null; item?: ClientOrderProduct};

export function usePickerViewport(items:ClientOrderProduct[], search:string, context:Query | null,
  refresh:'local' | ReadonlySet<string> | null, onImages:(rows:PickerImage[])=>void,
  onVisibleProducts:(rows:ClientOrderProduct[])=>void, onInvalidPage:()=>void, onPaused:(ids:string[])=>void, pausePhotos = false) {
  const visible = React.useRef<Token[]>([]);
  const update = React.useRef<() => void>(() => {});
  const rows = React.useRef(items);
  const paused = React.useRef(pausePhotos);
  React.useLayoutEffect(() => {
    if (!context) return;
    const {userId, ...query} = context;
    // The commercial response includes thumbnail metadata. Only ask the
    // dedicated image route for rows that still lack an image afterwards.
    const missingPhotos = new Set<string>();
    const inspectPhotos = (ids: string[]) => {
      if (!ids.length) return;
      for (const id of ids) missingPhotos.add(id);
      while (missingPhotos.size > 300) missingPhotos.delete(missingPhotos.values().next().value!);
      update.current();
    };
    const prices = viewportLane(180, 15000, (productGuids, signal) =>
      getClientOrderProductsBatch({...query, productGuids, pickerVisible:true},
        {expectedUserId:userId, signal, priority:'visible'}),
      products => {
        onVisibleProducts(products);
        inspectPhotos(products.filter(item => !productThumbnailUri(item)).map(item => item.guid));
      }, onInvalidPage, item => !!(item.freshness?.commercialPending || item.freshness?.receiptPricePending),
      ids => { onPaused(ids); inspectPhotos(ids); });
    const photos = viewportLane(700, 60000, (productGuids, signal) =>
      getPickerImages({...query, productGuids}, userId, signal), onImages, onInvalidPage);
    update.current = () => {
      const commercial:string[] = [];
      const images:string[] = [];
      for (const token of visible.current) {
        if (token.index == null) continue;
        const item = rows.current[token.index];
        if (!item?.guid || (token.item && token.item.guid !== item.guid)) continue;
        const needsPrice = refresh === 'local' || refresh?.has(item.guid) || item.freshness?.refreshPaused
          || item.freshness?.commercialPending || item.freshness?.receiptPricePending
          || (item.freshness?.priceStatus === 'unknown' && !item.freshness.commercialCheckedAt);
        if (needsPrice) commercial.push(item.guid);
        if (!paused.current && (!needsPrice || missingPhotos.has(item.guid))
          && !productThumbnailUri(item) && !hasCachedProductThumbnail(userId, item)) images.push(item.guid);
      }
      prices(commercial);
      photos(images);
    };
    update.current();
    return () => { update.current = () => {}; prices([]); photos([]); };
  }, [context, search, refresh, onImages, onVisibleProducts, onInvalidPage, onPaused]);
  React.useLayoutEffect(() => { rows.current = items; paused.current = pausePhotos; update.current(); }, [items, pausePhotos]);
  return React.useCallback(({viewableItems}:{viewableItems:Token[]}) => {
    visible.current = viewableItems.slice(0,18);
    update.current();
  }, []);
}
