import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { db } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import { getStorage, ref, getDownloadURL } from "firebase/storage";
import { useCart } from "../context/CartContext";

const ProductDetail = () => {
  const { productId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const storage = getStorage();
  const { addToCart } = useCart();

  // Get product data passed from parent component
  const productFromState = location.state?.product;

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentMainImage, setCurrentMainImage] = useState(''); 
  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedMaterial, setSelectedMaterial] = useState("");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [addingToCart, setAddingToCart] = useState(false);

  // Utility function for image fetching
  const fetchImageURL = async (path) => {
    if (!path) return null;
    try {
      const url = await getDownloadURL(ref(storage, path));
      return url;
    } catch (error) {
      console.error("Error loading image from Storage:", path, error);
      return 'https://via.placeholder.com/400x300?text=Image+Load+Error';
    }
  };

  // Detect category from navigation or product data
  const detectCategory = () => {
    if (productFromState?.category) return productFromState.category;
    if (location.pathname.includes('local')) return 'localmarket';
    if (location.pathname.includes('print')) return 'printing';
    return 'emarket';
  };

  // Fetch Product from Firestore with fallback
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        
        let finalData = null;
        const fallbackImageUrl = 'https://via.placeholder.com/400x300?text=No+Image';

        // Use Data from Navigation State
        if (productFromState) {
          finalData = {
            ...productFromState,
            mainImage: productFromState.mainImage || productFromState.image || (Array.isArray(productFromState.imageUrls) && productFromState.imageUrls[0]?.url) || fallbackImageUrl, 
            galleryImages: productFromState.galleryImages || (Array.isArray(productFromState.imageUrls) && productFromState.imageUrls.slice(1).map(i => i.url)) || [],
            colors: productFromState.colors || productFromState.colorVariants || [], 
            sizes: productFromState.sizes || productFromState.sizeVariants || [], 
            materials: productFromState.materials || [],
            productDetails: productFromState.productDetails || {},
            features: productFromState.features || [],
            description: productFromState.description || "",
            price: productFromState.price || 0,
            originalPrice: productFromState.originalPrice || 0,
            colorImageMap: productFromState.colorImageMap || {}, 
            inStock: productFromState.inStock !== undefined ? productFromState.inStock : true,
            ratings: productFromState.ratings || 0,
            reviews: productFromState.reviews || 0,
            coupons: productFromState.coupons || [],
            sizeChart: productFromState.sizeChart || null,
          };
        } else {
          // Fetch from Firestore
          const productRef = doc(db, "products", productId);
          const snap = await getDoc(productRef);

          if (snap.exists()) {
            const data = snap.data();
            
            let mainImg = fallbackImageUrl;
            let galleryImgs = [];

            // Image loading logic
            if (data.mainImagePath) {
              mainImg = await fetchImageURL(data.mainImagePath);
            } else if (Array.isArray(data.imageUrls) && data.imageUrls.length > 0) {
              mainImg = data.imageUrls[0].url || fallbackImageUrl;
              galleryImgs = data.imageUrls.slice(1).map(i => i.url).filter(Boolean);
            } else if (data.image) {
              mainImg = data.image;
            }

            // Load gallery images
            if (data.gallery?.length > 0) {
              for (let p of data.gallery) {
                const url = await fetchImageURL(p);
                if (url) galleryImgs.push(url);
              }
            }

            finalData = {
              ...data,
              id: snap.id,
              mainImage: mainImg,
              galleryImages: galleryImgs,
              colors: data.colors || data.colorVariants || [],
              sizes: data.sizes || data.sizeVariants || [],
              materials: data.materials || [],
              productDetails: data.productDetails || {},
              features: data.features || [],
              description: data.description || "",
              price: data.price || 0,
              originalPrice: data.originalPrice || 0,
              colorImageMap: data.colorImageMap || {},
              inStock: data.inStock !== undefined ? data.inStock : true,
              ratings: data.ratings || 0,
              reviews: data.reviews || 0,
              coupons: data.coupons || [],
              sizeChart: data.sizeChart || null,
            };
          }
        }

        setProduct(finalData);

        if (finalData) {
          setCurrentMainImage(finalData.mainImage); 
          setSelectedColor(finalData.colors[0] || '');
          setSelectedSize(finalData.sizes[0] || '');
          setSelectedMaterial(finalData.materials[0] || '');
          setSelectedImageIndex(0);
        }

      } catch (error) {
        console.error("Error fetching product:", error);
        setProduct(null);
      } finally {
        setLoading(false);
      }
    };

    if (productId) fetchProduct();
  }, [productId, productFromState, storage]);

  // Handle color change
  const handleColorChange = async (color) => {
    setSelectedColor(color);
    setSelectedImageIndex(0);

    if (product) {
      const colorImagePath = product.colorImageMap ? product.colorImageMap[color] : null;

      if (colorImagePath) {
        if (colorImagePath.startsWith('http')) {
          setCurrentMainImage(colorImagePath);
        } else {
          const newImageUrl = await fetchImageURL(colorImagePath);
          setCurrentMainImage(newImageUrl);
        }
      } else {
        setCurrentMainImage(product.mainImage);
      }
    }
  };

  // Get all images for display
  const getAllImages = () => {
    if (!product || !currentMainImage) return [];
    
    const allImages = [currentMainImage];
    
    if (product.galleryImages && product.galleryImages.length > 0) {
      product.galleryImages.forEach(imgUrl => {
        if (imgUrl !== currentMainImage) {
          allImages.push(imgUrl);
        }
      });
    }
    
    return allImages.filter(Boolean); 
  };

  // Add to Cart with notification
  const handleAddToCart = async () => {
    if (!product || !product.inStock) return;

    setAddingToCart(true);
    
    try {
      const imageForCart = currentMainImage; 
      const uniqueId = `${product.id}-${selectedColor}-${selectedSize}-${selectedMaterial}`;

      const selectedProduct = {
        id: product.id,
        name: product.name,
        price: product.price,
        originalPrice: product.originalPrice,
        quantity,
        selectedColor,
        selectedSize,
        selectedMaterial,
        image: imageForCart,
        description: product.description,
        colors: product.colors || [],
        sizes: product.sizes || [],
        materials: product.materials || []
      };

      // Use the CartContext addToCart function which handles notification
      addToCart(selectedProduct);
      
      // Optional: Show additional success feedback
      setTimeout(() => {
        setAddingToCart(false);
      }, 1000);
      
    } catch (error) {
      console.error("Error adding to cart:", error);
      setAddingToCart(false);
    }
  };

  // Buy Now
  const handleBuyNow = () => {
    if (!product) return;

    const imageForCart = currentMainImage; 
    const uniqueId = `${product.id}-${selectedColor}-${selectedSize}-${selectedMaterial}`;

    const selectedProduct = {
      id: product.id,
      name: product.name,
      price: product.price,
      originalPrice: product.originalPrice,
      quantity,
      selectedColor,
      selectedSize,
      selectedMaterial,
      image: imageForCart,
      description: product.description,
      colors: product.colors || [],
      sizes: product.sizes || [],
      materials: product.materials || []
    };

    // Add to cart first
    addToCart(selectedProduct);
    
    // Then navigate to checkout
    setTimeout(() => {
      navigate("/checkout");
    }, 500);
  };

  const incrementQuantity = () => setQuantity((p) => p + 1);
  const decrementQuantity = () => setQuantity((p) => (p > 1 ? p - 1 : 1));

  // Get back button path based on category
  const getBackButtonPath = () => {
    const category = detectCategory();
    switch(category) {
      case 'localmarket': return '/local-market';
      case 'printing': return '/printing';
      default: return '/e-market';
    }
  };

  const getCategoryName = () => {
    const category = detectCategory();
    switch(category) {
      case 'localmarket': return 'Local Market';
      case 'printing': return 'Printing Services';
      default: return 'E-Market';
    }
  };

  // UI Rendering
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-600 mb-4">Product Not Found</h2>
          <button
            onClick={() => navigate(getBackButtonPath())}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-lg font-medium"
          >
            Back to {getCategoryName()}
          </button>
        </div>
      </div>
    );
  }

  const allImages = getAllImages();
  const discountPercentage = product.originalPrice > product.price 
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gray-50 py-4">
      <div className="max-w-6xl mx-auto px-4">
        
        {/* Breadcrumb */}
        <nav className="flex mb-4" aria-label="Breadcrumb">
          <ol className="flex items-center space-x-2 text-sm">
            <li>
              <button 
                onClick={() => navigate("/")}
                className="text-gray-500 hover:text-gray-700"
              >
                Home
              </button>
            </li>
            <li>
              <span className="text-gray-400">›</span>
            </li>
            <li>
              <button 
                onClick={() => navigate(getBackButtonPath())}
                className="text-gray-500 hover:text-gray-700"
              >
                {getCategoryName()}
              </button>
            </li>
            <li>
              <span className="text-gray-400">›</span>
            </li>
            <li>
              <span className="text-gray-600">{product.name.split(' ').slice(0, 2).join(' ')}</span>
            </li>
          </ol>
        </nav>

        <div className="bg-white rounded-xl shadow-sm border">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
            
            {/* Product Images */}
            <div className="space-y-4">
              {/* Main Image */}
              <div className="bg-gray-100 rounded-xl overflow-hidden">
                <img
                  src={allImages[selectedImageIndex] || 'https://via.placeholder.com/400x300?text=Image+Loading+Error'}
                  alt={product.name}
                  className="w-full h-80 object-cover"
                />
              </div>

              {/* Thumbnail Images */}
              {allImages.length > 0 && (
                <div className="grid grid-cols-4 gap-3">
                  {allImages.map((image, index) => (
                    <button
                      key={index}
                      onClick={() => setSelectedImageIndex(index)}
                      className={`bg-gray-100 rounded-lg overflow-hidden border transition-all ${
                        selectedImageIndex === index 
                          ? 'border-purple-500 scale-105' 
                          : 'border-transparent hover:border-gray-300'
                      }`}
                    >
                      <img
                        src={image}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-16 object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Details */}
            <div className="space-y-6">
              
              {/* Product Header */}
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">{product.name}</h1>
                
                {/* Ratings and Reviews */}
                <div className="flex items-center space-x-4 mb-3">
                  <div className="flex items-center bg-green-600 text-white px-2 py-1 rounded text-sm">
                    <span className="font-bold">4.2</span>
                    <svg className="w-4 h-4 ml-1" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/>
                    </svg>
                  </div>
                  <span className="text-blue-600 font-medium text-sm">{product.ratings.toLocaleString()} ratings</span>
                  <span className="text-gray-400">|</span>
                  <span className="text-blue-600 font-medium text-sm">{product.reviews.toLocaleString()} reviews</span>
                </div>

                {/* Stock Status */}
                <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium mb-3 ${
                  product.inStock 
                    ? 'bg-green-100 text-green-800' 
                    : 'bg-red-100 text-red-800'
                }`}>
                  {product.inStock ? 'In Stock' : 'Out of Stock'}
                </div>

                <p className="text-gray-600 text-sm leading-relaxed">{product.description}</p>
              </div>

              {/* Product Features */}
              <div className="space-y-2">
                {product.features?.map((feature, index) => (
                  <div key={index} className="flex items-center text-sm text-gray-700">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                    {feature}
                  </div>
                ))}
              </div>

              {/* Color Selection */}
              {product.colors && product.colors.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {detectCategory() === 'localmarket' ? 'Variant' : 'Color'}: <span className="text-purple-600">
                      {selectedColor.startsWith('#') ? 'Selected' : selectedColor}
                    </span>
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        onClick={() => handleColorChange(color)}
                        className={`px-3 py-1 rounded border font-medium text-sm transition-all ${
                          selectedColor === color
                            ? 'border-purple-500 bg-purple-50 text-purple-700'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                        }`}
                        style={color.startsWith('#') ? {backgroundColor: color, color: '#fff'} : {}}
                      >
                        {color.startsWith('#') ? '●' : color}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Price Section */}
              <div className="space-y-1">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{product.price}
                  </span>
                  {product.originalPrice > product.price && (
                    <>
                      <span className="text-lg text-gray-500 line-through">
                        ₹{product.originalPrice}
                      </span>
                      <span className="bg-red-100 text-red-600 px-2 py-1 rounded text-xs font-bold">
                        {discountPercentage}% off
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Size Selection */}
              {product.sizes && product.sizes.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Size: <span className="text-purple-600">{selectedSize}</span>
                    </h3>
                    {product.sizeChart && (
                      <button className="text-blue-600 text-sm hover:underline">
                        Size Chart
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((size) => (
                      <button
                        key={size}
                        onClick={() => setSelectedSize(size)}
                        className={`px-3 py-2 rounded border font-medium text-sm transition-all ${
                          selectedSize === size
                            ? 'border-purple-500 bg-purple-50 text-purple-700'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Material Selection */}
              {product.materials && product.materials.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Material: <span className="text-purple-600">{selectedMaterial}</span>
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {product.materials.map((material) => (
                      <button
                        key={material}
                        onClick={() => setSelectedMaterial(material)}
                        className={`px-3 py-2 rounded border font-medium text-sm transition-all ${
                          selectedMaterial === material
                            ? 'border-purple-500 bg-purple-50 text-purple-700'
                            : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                        }`}
                      >
                        {material}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Details Table */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-gray-900">Product details</h3>
                <div className="space-y-2 text-sm">
                  {product.productDetails && Object.entries(product.productDetails).map(([key, value]) => (
                    <div key={key} className="flex">
                      <span className="w-1/3 text-gray-600 capitalize">
                        {key.replace(/([A-Z])/g, ' $1').toLowerCase()}
                      </span>
                      <span className="w-2/3 text-gray-900">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Coupons and Offers */}
              {product.coupons && product.coupons.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-gray-900">Offers for you</h3>
                  <div className="space-y-2">
                    {product.coupons.map((coupon, index) => (
                      <div key={index} className="border border-green-200 bg-green-50 rounded-lg p-3">
                        <div className="flex items-start space-x-2">
                          <span className="bg-green-500 text-white px-2 py-1 rounded text-xs font-bold mt-1">
                            {coupon.title}
                          </span>
                          <div className="flex-1">
                            <p className="text-sm text-gray-700">{coupon.description}</p>
                            <span className="text-blue-600 text-xs font-medium">{coupon.terms}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Selector */}
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-gray-900">Quantity</h3>
                <div className="flex items-center border border-gray-300 rounded-lg w-fit">
                  <button 
                    onClick={decrementQuantity}
                    className="px-3 py-1 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-l-lg transition-colors"
                  >
                    -
                  </button>
                  <span className="px-4 py-1 border-x border-gray-300 font-medium min-w-8 text-center">
                    {quantity}
                  </span>
                  <button 
                    onClick={incrementQuantity}
                    className="px-3 py-1 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-r-lg transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <button
                  onClick={handleAddToCart}
                  disabled={!product.inStock || addingToCart}
                  className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all flex items-center justify-center ${
                    product.inStock && !addingToCart
                      ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-md hover:shadow-lg'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {addingToCart ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Adding...
                    </>
                  ) : (
                    product.inStock ? 'Add to Cart' : 'Out of Stock'
                  )}
                </button>

                <button
                  onClick={handleBuyNow}
                  disabled={!product.inStock}
                  className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
                    product.inStock
                      ? 'bg-green-600 hover:bg-green-700 text-white shadow-md hover:shadow-lg'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  Buy Now
                </button>
              </div>

              {/* Additional Info */}
              <div className="pt-4 border-t border-gray-200">
                <div className="text-xs text-gray-500 space-y-1">
                  <div>✓ 10 days return policy</div>
                  <div>✓ Cash on delivery available</div>
                  <div>✓ Free delivery on orders above ₹499</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;