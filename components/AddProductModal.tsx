'use client';

import { useEffect, useId, useState, useRef } from 'react';
import { X, ChevronDown } from 'lucide-react';
import { useAction, useMutation } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ConvexError } from 'convex/values';
import {
  getProductCategory,
  getProductCategorySection,
  productCategories,
} from '@/lib/productCategories';
import { PhotoSequence } from './PhotoSequence';
import Toast from './Toast';
import { photoViews, type ProductRecord } from './ProductDetailsModal';

type PhotoSlot = (typeof photoViews)[number][0];
type PhotoDraft = { file: File; preview: string; reference?: string };

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  product?: ProductRecord;
}

const FITS = [
  'Slim Fit',
  'Regular Fit',
  'Relaxed Fit',
  'Skinny Fit',
  'Tapered Fit',
  'Oversized Fit',
  'Comfort Fit',
  'Loose Fit',
  'Tailored Fit'
];

type ColorRow = {
  id: number;
  name: string;
  picker: string;
  saved?: ProductRecord['product_images'];
  drafts: Partial<Record<PhotoSlot, PhotoDraft | null>>;
};

function previewOf(row: ColorRow, slot: PhotoSlot) {
  const draft = row.drafts[slot];
  return draft === null ? undefined : draft?.preview ?? row.saved?.[slot];
}

const blankColor = (id: number): ColorRow => ({ id, name: '', picker: '#000000', drafts: {} });

const addProductMutation = makeFunctionReference<"mutation">(
  "products:addProduct"
);
const editProductMutation = makeFunctionReference<"mutation">("productEdits:update");
const createProductUploadMutation = makeFunctionReference<"mutation">("media:createProductUpload");
const finishProductUploadAction = makeFunctionReference<"action">("media:finishProductUpload");

const getErrorMessage = (error: unknown) => {
  if (error instanceof ConvexError && typeof error.data === 'string') {
    return error.data;
  }
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'Could not save the product. Please try again.';
};

export default function AddProductModal({ isOpen, onClose, onSuccess, product }: AddProductModalProps) {
  const [original] = useState(product);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [productName, setProductName] = useState(original?.product_name ?? '');
  const [colors, setColors] = useState<ColorRow[]>(() => original?.colors?.length
    ? original.colors.map((color, id) => ({
        ...color, id, drafts: {},
        saved: id === 0 ? original.product_images : original.colorGalleries?.find(g => g.color === color.name)?.images,
      }))
    : [{ ...blankColor(0), saved: original?.product_images }]);
  const nextId = useRef(colors.length);
  const [activeId, setActiveId] = useState(0);
  const active = colors.find(row => row.id === activeId) ?? colors[0];
  const emptyViews = photoViews.filter(([slot]) => !previewOf(active, slot));
  const photoPreviews = useRef(new Set<string>());
  const [mainCategory, setMainCategory] = useState(original?.category?.main_category ?? '');
  const [subCategory, setSubCategory] = useState(original?.category?.sub_category ?? '');
  const [subSubCategory, setSubSubCategory] = useState(original?.category?.sub_sub_category ?? '');
  const [fit, setFit] = useState(original?.size?.fit ?? '');
  const [availableSizes, setAvailableSizes] = useState(original?.size?.available_sizes ?? []);
  const [basePrice, setBasePrice] = useState(original ? String(original.price.base_price) : '');
  const [discount, setDiscount] = useState(original ? String(original.price.discount) : '');
  const [material, setMaterial] = useState(original?.material ?? '');
  const [productDescription, setProductDescription] = useState(original?.product_description ?? '');
  const [stock, setStock] = useState(original?.stock == null ? '' : String(original.stock));
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showFitDropdown, setShowFitDropdown] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  
  const commonSizes = [...new Set([28, 30, 32, 34, 36, 38, 40, 42, ...(original?.size?.available_sizes ?? [])])].sort((a, b) => a - b);
  const selectedMainCategory = getProductCategory(mainCategory);
  const selectedSubCategory = getProductCategorySection(mainCategory, subCategory);

  const toggleSize = (size: number) => {
    if (availableSizes.includes(size)) {
      setAvailableSizes(availableSizes.filter(s => s !== size));
    } else {
      setAvailableSizes([...availableSizes, size].sort((a, b) => a - b));
    }
  };

  const addProduct = useMutation(addProductMutation);
  const editProduct = useMutation(editProductMutation);
  const createProductUpload = useMutation(createProductUploadMutation);
  const finishProductUpload = useAction(finishProductUploadAction);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (original && isOpen && dialog && !dialog.open) dialog.showModal();
  }, [original, isOpen]);

  useEffect(() => {
    const previews = photoPreviews.current;
    return () => previews.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const choosePhoto = (slot: PhotoSlot, file?: File) => {
    const previous = active.drafts[slot]?.preview;
    if (previous) {
      URL.revokeObjectURL(previous);
      photoPreviews.current.delete(previous);
    }
    const draft = file ? { file, preview: URL.createObjectURL(file) } : null;
    if (draft) photoPreviews.current.add(draft.preview);
    setColors(rows => rows.map(row => row.id === active.id
      ? { ...row, drafts: { ...row.drafts, [slot]: draft } } : row));
  };

  // Helper function to resize image to max 2MB
  const resizeImage = async (file: File): Promise<Blob> => {
    const MAX_SIZE = 2 * 1024 * 1024; // 2MB in bytes
    
    // If file is already under 2MB, return it as-is
    if (file.size <= MAX_SIZE) {
      return file;
    }
    
    // Otherwise, compress it to 2MB
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const width = img.width;
          const height = img.height;
          const quality = 0.9;
          
          // Start with original dimensions, will reduce if needed
          canvas.width = width;
          canvas.height = height;
          
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          // Try to compress to under 2MB
          const tryCompress = (q: number, w: number, h: number) => {
            canvas.width = w;
            canvas.height = h;
            const context = canvas.getContext('2d');
            context?.drawImage(img, 0, 0, w, h);
            
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  if (blob.size <= MAX_SIZE || q <= 0.1) {
                    // Under 2MB or minimum quality reached
                    resolve(blob);
                  } else if (q > 0.3) {
                    // Try with lower quality first
                    tryCompress(q - 0.1, w, h);
                  } else {
                    // If quality is already low, reduce dimensions
                    const newWidth = Math.floor(w * 0.9);
                    const newHeight = Math.floor(h * 0.9);
                    tryCompress(0.9, newWidth, newHeight);
                  }
                } else {
                  reject(new Error('Failed to create blob'));
                }
              },
              'image/jpeg',
              q
            );
          };
          
          tryCompress(quality, width, height);
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Upload directly to products; verify the image and owner before attaching it.
  const uploadImage = async (file: File): Promise<string> => {
    const resizedBlob = await resizeImage(file);
    const { uploadId, uploadUrl } = await createProductUpload({ contentType: resizedBlob.type, size: resizedBlob.size });
    const result = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': resizedBlob.type },
      body: resizedBlob,
    });
    if (!result.ok) throw new Error('Image upload failed. Please try again.');
    return await finishProductUpload({ uploadId });
  };

  const uploadGalleries = async () => {
    const galleries = [];
    for (const row of colors) {
      const images: Partial<Record<PhotoSlot, string>> = {};
      for (const [slot, label] of photoViews) {
        const draft = row.drafts[slot];
        if (draft) {
          setUploadProgress(`Uploading ${row.name} · ${label}…`);
          // Retain the upload receipt for retries after a later photo fails.
          const reference = draft.reference ?? await uploadImage(draft.file);
          setColors(rows => rows.map(c => c.id === row.id
            ? { ...c, drafts: { ...c.drafts, [slot]: { ...draft, reference } } } : c));
          images[slot] = reference;
        } else {
          const saved = previewOf(row, slot);
          if (saved) images[slot] = saved;
        }
      }
      galleries.push({ color: row.name.trim(), images });
    }
    return galleries;
  };

  const handleSubmit = async () => {
    const nextColors = colors.map(({name, picker}) => ({ name: name.trim(), picker }));
    const colorsChanged = nextColors.length !== original?.colors.length ||
      nextColors.some((c, i) => c.name !== original?.colors[i]?.name || c.picker !== original?.colors[i]?.picker);
    const galleryChanged = colorsChanged || colors.some(c => Object.keys(c.drafts).length);
    if (galleryChanged) {
      if (nextColors.some(c => !c.name || !/^#[a-f0-9]{6}$/i.test(c.picker)) ||
          new Set(nextColors.map(c => c.name.toLowerCase())).size !== nextColors.length) {
        setToast({ message: 'Give every colour a unique name and a valid hex code.', type: 'error' });
        return;
      }
      const missing = colors.find(row => !previewOf(row, 'cover_image'));
      if (missing) {
        setActiveId(missing.id);
        setToast({ message: `Add a cover photo for ${missing.name}.`, type: 'error' });
        return;
      }
    }
    if (original) {
      const categoryChanged = mainCategory !== (original.category?.main_category ?? '')
        || subCategory !== (original.category?.sub_category ?? '')
        || subSubCategory !== (original.category?.sub_sub_category ?? '');
      const sizeChanged = fit !== (original.size?.fit ?? '')
        || availableSizes.join(',') !== (original.size?.available_sizes ?? []).join(',');
      const priceChanged = basePrice !== String(original.price.base_price) || discount !== String(original.price.discount);
      const stockChanged = stock !== (original.stock == null ? '' : String(original.stock));
      const updates = {
        ...(productName !== original.product_name && { product_name: productName }),
        ...(productDescription !== original.product_description && { product_description: productDescription }),
        ...(material !== original.material && { material }),
        ...(colorsChanged && { colors: nextColors }),
        ...(categoryChanged && { category: { main_category: mainCategory, sub_category: subCategory, sub_sub_category: subSubCategory } }),
        ...(sizeChanged && { size: { fit, available_sizes: availableSizes } }),
        ...(priceChanged && { price: { base_price: Number(basePrice), discount: Number(discount) } }),
        ...(stockChanged && { inventory: { previousStock: original.stock ?? 0, stock: stock.trim() ? Number(stock) : NaN } }),
      };

      try {
        setToast(null);
        setIsSubmitting(true);
        if (galleryChanged || Object.keys(updates).length) {
          const photos = galleryChanged
            ? { galleries: await uploadGalleries(), previousGalleryVersion: original.galleryVersion ?? 0 }
            : {};
          setUploadProgress('Saving changes…');
          await editProduct({ productId: original._id, ...updates, ...photos });
        }
        dialogRef.current?.close();
      } catch (error) {
        setToast({ message: getErrorMessage(error), type: 'error' });
      } finally {
        setUploadProgress('');
        setIsSubmitting(false);
      }
      return;
    }

    // Validation
    if (!productName.trim()) {
      setToast({ message: 'Please enter a product name', type: 'error' });
      return;
    }
    if (colors.length === 0 || !colors[0].name.trim()) {
      setToast({ message: 'Please enter at least one color', type: 'error' });
      return;
    }
    if (!mainCategory.trim() || !subCategory.trim() || !subSubCategory.trim()) {
      setToast({ message: 'Please select main, sub, and sub-sub category', type: 'error' });
      return;
    }
    if (!fit.trim()) {
      setToast({ message: 'Please select a fit type', type: 'error' });
      return;
    }
    if (availableSizes.length === 0) {
      setToast({ message: 'Please select at least one size', type: 'error' });
      return;
    }
    if (!basePrice || parseFloat(basePrice) <= 0) {
      setToast({ message: 'Please enter a valid base price', type: 'error' });
      return;
    }
    if (!material.trim()) {
      setToast({ message: 'Please enter a material', type: 'error' });
      return;
    }
    if (!productDescription.trim()) {
      setToast({ message: 'Please enter a product description', type: 'error' });
      return;
    }
    if (!stock || parseInt(stock) < 0) {
      setToast({ message: 'Please enter a valid stock quantity', type: 'error' });
      return;
    }

    try {
      setIsSubmitting(true);
      const galleries = await uploadGalleries();
      const productData = {
        product_name: productName,
        colors: nextColors,
        category: {
          main_category: mainCategory,
          sub_category: subCategory,
          sub_sub_category: subSubCategory
        },
        size: {
          fit: fit,
          available_sizes: availableSizes
        },
        price: {
          base_price: parseFloat(basePrice),
          discount: parseFloat(discount) || 0
        },
        material: material,
        product_description: productDescription,
        stock: parseInt(stock),
        galleries,
      };
      
      setUploadProgress('Saving product details...');
      await addProduct(productData);
      setUploadProgress('Product added successfully!');
      
      // Reset form
      setProductName('');
      setColors([blankColor(0)]);
      setActiveId(0);
      setMainCategory('');
      setSubCategory('');
      setSubSubCategory('');
      setFit('');
      setAvailableSizes([]);
      setBasePrice('');
      setDiscount('');
      setMaterial('');
      setProductDescription('');
      setStock('');
      photoPreviews.current.forEach(url => URL.revokeObjectURL(url));
      photoPreviews.current.clear();
      setToast({ message: 'Product added successfully!', type: 'success' });
      onSuccess?.();
      setTimeout(() => {
        onClose();
        setUploadProgress('');
      }, 1500);
    } catch (error: unknown) {
      console.error('Error adding product:', error);
      setToast({ message: getErrorMessage(error), type: 'error' });
      setUploadProgress('');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <>
      <div className={original ? 'bg-neutral-50' : 'bg-neutral-50 rounded-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto'}>
        {/* Header */}
        <div className="bg-white border-b border-neutral-200 px-6 py-4 sticky top-0 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => original ? dialogRef.current?.close() : onClose()}
                disabled={isSubmitting}
                aria-label={original ? 'Cancel editing' : 'Close add product'}
                className="p-2 hover:bg-neutral-100 rounded-lg text-neutral-500 hover:text-black disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X size={20} />
              </button>
              <h2 id={titleId} className="text-xl font-semibold text-black">{original ? 'Edit product' : 'Add Products'}</h2>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-6 py-2 bg-[#171717] text-white rounded-lg hover:bg-[#404040] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {original ? (isSubmitting ? 'Saving…' : 'Save changes') : (isSubmitting ? 'Publishing...' : 'Publish')}
              </button>
            </div>
          </div>
          {original && toast && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {toast.message}
            </p>
          )}
          {/* Progress Indicator */}
          {uploadProgress && (
            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                <div className="bg-[#171717] h-full rounded-full animate-pulse" style={{ width: '100%' }}></div>
              </div>
              <span className="text-sm text-neutral-500 whitespace-nowrap">{uploadProgress}</span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          <div>
            <fieldset disabled={isSubmitting} className="min-w-0 space-y-6">
              {/* Row 1 - Product Name */}
              <div>
                <label htmlFor={`${titleId}-name`} className="block text-sm font-medium text-black mb-2">Product Name</label>
                <input
                  id={`${titleId}-name`}
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Slim Fit Denim Jeans"
                  className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                />
              </div>

              {/* Row 2 - Colors */}
              <div>
                <label className="block text-sm font-medium text-black mb-2">Colors</label>
                <div className="space-y-3">
                  {colors.map((color, index) => (
                    <div key={color.id} className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        aria-label={`Color ${index + 1} name`}
                        value={color.name}
                        onChange={(e) => {
                          const newColors = [...colors];
                          newColors[index] = { ...color, name: e.target.value };
                          setColors(newColors);
                        }}
                        placeholder="Dark Blue"
                        className="flex-1 px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                      />
                      <input
                        type="color"
                        aria-label={`Color ${index + 1} swatch`}
                        value={color.picker}
                        onChange={(e) => {
                          const newColors = [...colors];
                          newColors[index] = { ...color, picker: e.target.value };
                          setColors(newColors);
                        }}
                        className="w-12 h-10 border border-neutral-200 rounded-lg cursor-pointer"
                      />
                      <input
                        type="text"
                        aria-label={`Color ${index + 1} hex code`}
                        value={color.picker}
                        onChange={(e) => {
                          const newColors = [...colors];
                          newColors[index] = { ...color, picker: e.target.value };
                          setColors(newColors);
                        }}
                        placeholder="#00008B"
                        className="w-28 px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                      />
                      {colors.length > 1 && (
                        <button
                          onClick={() => {
                            for (const draft of Object.values(color.drafts)) {
                              if (draft) {
                                URL.revokeObjectURL(draft.preview);
                                photoPreviews.current.delete(draft.preview);
                              }
                            }
                            setColors(colors.filter(c => c.id !== color.id));
                          }}
                          aria-label={`Remove color ${index + 1}`}
                          className="p-2 text-[#C86565] hover:bg-[#F7E4E4] rounded-lg"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      const row = blankColor(nextId.current++);
                      setColors([...colors, row]);
                      setActiveId(row.id);
                    }}
                    className="flex items-center gap-2 px-4 py-2 text-[#171717] hover:bg-[#F5F5F5] rounded-lg font-medium text-sm"
                  >
                    <span className="text-lg">+</span>
                    <span>Add Color</span>
                  </button>
                </div>
              </div>

              <fieldset className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 text-black">
                <legend className="px-1 text-sm font-semibold">Photos by colour</legend>
                <div className="flex flex-wrap gap-2">
                  {colors.map((row, index) => (
                    <button key={row.id} type="button" aria-pressed={active.id === row.id}
                      onClick={() => setActiveId(row.id)}
                      className="flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-2 text-sm aria-pressed:border-black aria-pressed:bg-neutral-100">
                      <span className="size-3 rounded-full border border-black/15" style={{backgroundColor: row.picker}}/>
                      {row.name || `Colour ${index + 1}`}{!index && ' · Default'}
                      <span className="text-neutral-500">{photoViews.filter(([slot]) => previewOf(row, slot)).length}/5</span>
                    </button>
                  ))}
                </div>
                <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <p>Each colour needs a cover. The other four views are optional.</p>
                  {active !== colors[0] && <button type="button" className="font-medium underline underline-offset-4"
                    onClick={() => setColors([active, ...colors.filter(c => c.id !== active.id)])}>Make default</button>}
                </div>
                {emptyViews.length > 1 && (
                  <label className="mb-3 block cursor-pointer rounded-lg border border-dashed border-neutral-300 p-3 text-sm focus-within:ring-2">
                    <strong>Add multiple photos</strong>
                    <span className="ml-2 text-neutral-600">{emptyViews.map(([, label]) => label).join(' → ')}</span>
                    <input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={event => {
                        const files = Array.from(event.target.files ?? []);
                        event.target.value = '';
                        if (files.length > emptyViews.length) {
                          setToast({ message: `Choose up to ${emptyViews.length} photos for the remaining views.`, type: 'error' });
                          return;
                        }
                        files.forEach((file, i) => choosePhoto(emptyViews[i][0], file));
                      }} />
                  </label>
                )}
                {original && !original.colorGalleries && original.colors.length > 1 && (
                  <p className="mb-3 text-sm text-neutral-600">This listing shares one gallery. Keep those photos with the first colour and add covers for the others when changing photos or colours.</p>
                )}
                <PhotoSequence sources={photoViews.flatMap(([slot]) => previewOf(active, slot) || [])}>
                  {(allowed, settled) => (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {photoViews.map(([slot, label]) => {
                        const url = previewOf(active, slot);
                        return <div key={slot} className="min-w-0 space-y-2">
                          <label className="block cursor-pointer space-y-2 rounded-lg focus-within:ring-2">
                            {url && allowed(url) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={url} alt={label} onLoad={() => settled(url)} onError={() => settled(url)}
                                className="aspect-square w-full rounded-lg border border-neutral-200 bg-neutral-50 object-contain" />
                            ) : <div className="grid aspect-square place-items-center rounded-lg border border-dashed border-neutral-300 bg-neutral-50 text-neutral-500">{url ? '…' : '+'}</div>}
                            <span className="block text-sm font-medium">{label}{slot === 'cover_image' && ' *'}</span>
                            <span className="block rounded-lg border border-neutral-200 py-1.5 text-center text-sm">{url ? 'Replace' : 'Add'}</span>
                            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="sr-only"
                              aria-label={`${url ? 'Replace' : 'Add'} ${label.toLowerCase()} photo for ${active.name}`}
                              onChange={event => {
                                const file = event.target.files?.[0];
                                if (file) choosePhoto(slot, file);
                                event.target.value = '';
                              }} />
                          </label>
                          {url && <button type="button" onClick={() => choosePhoto(slot)} className="w-full text-xs text-neutral-600">Remove</button>}
                        </div>;
                      })}
                    </div>
                  )}
                </PhotoSequence>
              </fieldset>

              {/* Row 3 - Category */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <label htmlFor="main-category" className="block text-sm font-medium text-black mb-2">Main Category</label>
                  <select
                    id="main-category"
                    value={mainCategory}
                    onChange={(event) => {
                      setMainCategory(event.target.value);
                      setSubCategory('');
                      setSubSubCategory('');
                    }}
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-neutral-300"
                  >
                    <option value="">Select category</option>
                    {productCategories.map((category) => (
                      <option key={category.label} value={category.label}>{category.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sub-category" className="block text-sm font-medium text-black mb-2">Sub Category</label>
                  <select
                    id="sub-category"
                    value={subCategory}
                    disabled={!mainCategory}
                    onChange={(event) => {
                      setSubCategory(event.target.value);
                      setSubSubCategory('');
                    }}
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg bg-white text-black focus:outline-none focus:ring-2 focus:ring-neutral-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">Select sub category</option>
                    {selectedMainCategory?.sections.map((section) => (
                      <option key={section.title} value={section.title}>{section.title}</option>
                    ))}
                  </select>
                </div>
                <fieldset className="min-w-0 lg:col-span-2">
                  <legend className="text-sm font-medium text-black mb-2">
                    Product type (sub-sub category)
                    {selectedSubCategory && <span className="ml-2 font-normal text-neutral-500">{selectedSubCategory.items.length} options</span>}
                  </legend>
                  {selectedSubCategory ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedSubCategory.items.map((item) => (
                        <label key={item} className="cursor-pointer">
                          <input
                            type="radio"
                            name="product-type"
                            value={item}
                            checked={subSubCategory === item}
                            onChange={() => setSubSubCategory(item)}
                            className="peer sr-only"
                          />
                          <span className="block rounded-lg border border-neutral-200 px-4 py-2 text-sm text-black transition hover:border-neutral-400 peer-checked:border-black peer-checked:bg-black peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black">
                            {item}
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-neutral-500">Select a main category and sub category to see all product types.</p>
                  )}
                </fieldset>
              </div>

              {/* Row 4 - Size */}
              <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <label className="block text-sm font-medium text-black mb-2">Fit</label>
                  <button
                    type="button"
                    onClick={() => setShowFitDropdown(!showFitDropdown)}
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black text-left flex items-center justify-between"
                  >
                    <span className={fit || 'text-neutral-400'}>{fit || 'Select fit'}</span>
                    <ChevronDown size={18} />
                  </button>
                  {showFitDropdown && (
                    <div className="absolute z-20 w-full mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {FITS.map((fitOption) => (
                        <button
                          key={fitOption}
                          type="button"
                          onClick={() => {
                            setFit(fitOption);
                            setShowFitDropdown(false);
                          }}
                          className="w-full px-4 py-2 text-left hover:bg-neutral-100 text-black"
                        >
                          {fitOption}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-black mb-2">Available Sizes</label>
                  <div className="flex flex-wrap gap-2">
                    {commonSizes.map((size) => (
                      <button
                        key={size}
                        onClick={() => toggleSize(size)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          availableSizes.includes(size)
                            ? 'bg-[#171717] text-white'
                            : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 5 - Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor={`${titleId}-price`} className="block text-sm font-medium text-black mb-2">Base Price (₹)</label>
                  <input
                    id={`${titleId}-price`}
                    type="number"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    placeholder="1999"
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                  />
                </div>
                <div>
                  <label htmlFor={`${titleId}-discount`} className="block text-sm font-medium text-black mb-2">Discount (%)</label>
                  <input
                    id={`${titleId}-discount`}
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder="15"
                    min="0"
                    max="100"
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                  />
                </div>
              </div>

              {/* Row 6 - Material & Stock */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor={`${titleId}-material`} className="block text-sm font-medium text-black mb-2">Material</label>
                  <input
                    id={`${titleId}-material`}
                    type="text"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="Denim"
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                  />
                </div>
                <div>
                  <label htmlFor={`${titleId}-stock`} className="block text-sm font-medium text-black mb-2">Stock Quantity</label>
                  <input
                    id={`${titleId}-stock`}
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="100"
                    min="0"
                    className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400"
                  />
                </div>
              </div>

              {/* Row 7 - Product Description */}
              <div>
                <label htmlFor={`${titleId}-description`} className="block text-sm font-medium text-black mb-2">Product Description</label>
                <textarea
                  id={`${titleId}-description`}
                  value={productDescription}
                  onChange={(e) => setProductDescription(e.target.value)}
                  placeholder="Classic dark blue slim fit jeans made from stretchable denim fabric."
                  rows={4}
                  className="w-full px-4 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4D4D4] text-black placeholder:text-neutral-400 resize-none"
                />
              </div>
            </fieldset>
          </div>
        </div>
      </div>
      
      {toast && !original && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );

  if (original) {
    return (
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={onClose}
        onCancel={(event) => { if (isSubmitting) event.preventDefault(); }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overscroll-contain rounded-2xl border border-neutral-200 bg-neutral-50 p-0 shadow-xl backdrop:bg-black/50"
      >
        {content}
      </dialog>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={(event) => { if (event.target === event.currentTarget && !isSubmitting) onClose(); }}
    >
      {content}
    </div>
  );
}
