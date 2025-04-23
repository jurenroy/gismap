import React, { useState, useEffect, createContext, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { IoLogOut, IoMenu, IoCart } from "react-icons/io5";
import { FaTimes, FaShoppingCart } from "react-icons/fa";
import { getMapTemplates } from "../../services/mapTemplateService";
import { BASE_URL, ACCESS_TOKEN, REFRESH_TOKEN } from "../../constants";

// Create Cart Context
const CartContext = createContext();

// Cart Provider Component
export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const MAX_ORDER_AMOUNT = 999999999.99;

  const getCartTotal = () => {
    return cartItems.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const isCartTotalValid = () => {
    return getCartTotal() <= MAX_ORDER_AMOUNT;
  };

  const addToCart = (template, quantity) => {
    // Calculate new total before adding
    const potentialTotal = cartItems.reduce((total, item) => {
      if (item.id === template.id) {
        return total + (item.price * (item.quantity + quantity));
      }
      return total + (item.price * item.quantity);
    }, 0);

    if (potentialTotal > MAX_ORDER_AMOUNT) {
      alert(`Cannot add item. Total order amount would exceed the maximum limit of ${MAX_ORDER_AMOUNT.toLocaleString()}`);
      return;
    }

    setCartItems(prevItems => {
      const existingItem = prevItems.find(item => item.id === template.id);
      if (existingItem) {
        return prevItems.map(item =>
          item.id === template.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prevItems, { ...template, quantity }];
    });
  };

  const removeFromCart = (templateId) => {
    setCartItems(prevItems => prevItems.filter(item => item.id !== templateId));
  };

  const updateQuantity = (templateId, newQuantity) => {
    // Calculate new total with updated quantity
    const potentialTotal = cartItems.reduce((total, item) => {
      if (item.id === templateId) {
        return total + (item.price * newQuantity);
      }
      return total + (item.price * item.quantity);
    }, 0);

    if (potentialTotal > MAX_ORDER_AMOUNT) {
      alert(`Cannot update quantity. Total order amount would exceed the maximum limit of ${MAX_ORDER_AMOUNT.toLocaleString()}`);
      return;
    }

    setCartItems(prevItems =>
      prevItems.map(item =>
        item.id === templateId
          ? { ...item, quantity: Math.max(1, newQuantity) }
          : item
      )
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      getCartTotal,
      isCartOpen,
      setIsCartOpen,
      isCartTotalValid
    }}>
      {children}
    </CartContext.Provider>
  );
}

// Custom hook to use cart
export const useCart = () => useContext(CartContext);

export default function GuestHomepage() {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mapTemplates, setMapTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    company: "",
    address: "",
    notes: "",
    paymentMethod: "gcash", // Default payment method
    paymentProof: null,
    paymentReference: "" // For payment reference number
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { cartItems, addToCart, removeFromCart, updateQuantity, getCartTotal, isCartOpen, setIsCartOpen, clearCart, isCartTotalValid } = useCart();

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    
    // Check total before proceeding
    if (!isCartTotalValid()) {
      alert(`Order total exceeds the maximum allowed amount of ${99999999.99.toLocaleString()}. Please reduce your order quantity.`);
      return;
    }

    setIsLoading(true); // Start loading

    try {
      // Validate total before submitting
      const total = getCartTotal();
      
      const formData = new FormData();
      formData.append("first_name", checkoutForm.firstName);
      formData.append("last_name", checkoutForm.lastName);
      formData.append("email", checkoutForm.email);
      formData.append("phone", checkoutForm.phone);
      formData.append("company", checkoutForm.company || "");
      formData.append("address", checkoutForm.address);
      formData.append("notes", checkoutForm.notes || "");
      formData.append("payment_method", checkoutForm.paymentMethod);
      formData.append("payment_reference", checkoutForm.paymentReference);
      formData.append("payment_proof", checkoutForm.paymentProof);
      formData.append("order_total", total);
      
      cartItems.forEach(item => {
        formData.append("templates", item.id);
      });

      const response = await fetch(`${BASE_URL}/api/guest-order/`, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        // Success: show confirmation, clear cart, etc.
        setShowCheckoutModal(false);
        clearCart();
        setShowSuccessModal(true); // Show success modal
      } else {
        // Error: show error message
        const data = await response.json();
        let errorMessage = "Failed to place order. ";
        
        // Handle specific validation errors
        if (data.order_total) {
          errorMessage += data.order_total.join(". ");
        } else {
          errorMessage += "Please check your input and try again.";
        }
        
        setErrorMessage(errorMessage);
        setShowFailedModal(true);
      }
    } catch (error) {
      setErrorMessage(error.message || "An error occurred while placing your order.");
      setShowFailedModal(true);
    } finally {
      setIsLoading(false); // Stop loading
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCheckoutForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  useEffect(() => {
    const fetchMapTemplates = async () => {
      try {
        const data = await getMapTemplates(true); // Pass true for public access
        setMapTemplates(data);
        setLoading(false);
      } catch (err) {
        setError("Failed to load map templates");
        setLoading(false);
      }
    };

    fetchMapTemplates();
  }, []);

  // Filter map templates based on search query
  const filteredTemplates = mapTemplates.filter(
    (template) =>
      template.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Mobile toggle button */}
      <button
        className={`fixed top-4 left-4 z-50 p-2 rounded-lg md:hidden transition-all duration-300 ${
          isSidebarOpen
            ? "bg-white text-[#213555] shadow-lg"
            : "bg-[#213555] text-white"
        }`}
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      >
        <IoMenu
          size={24}
          className={`transform transition-transform duration-300 ${
            isSidebarOpen ? "" : ""
          }`}
        />
      </button>
      {/* Sidebar */}
      <aside
        className={`bg-[#213555] w-80 p-5 border-r shadow-[0_4px_15px_rgba(255,255,255,0.5)] fixed md:relative h-full z-40 transition-transform duration-300 ease-in-out ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center">
            <img
              src="../src/assets/logofinal.png"
              alt="DENR Logo"
              className="h-[50px] w-auto"
            />
          </div>
        </div>
        <div className="w-full h-[2px] bg-white mt-2 border-b border-[#213555]"></div>
        {/* Navigation Buttons */}
        {/* <div className="flex flex-col gap-2 mb-4">
          <button
            onClick={() => {
              const token = localStorage.getItem(ACCESS_TOKEN);
              if (token) {
                navigate("/user/homepage");
              } else {
                navigate("/");
              }
            }}
            className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
          >
            Homepage
          </button>
          <button
            onClick={() => navigate("/guest/profile")}
            className="flex items-center gap-3 w-full p-3 text-white hover:bg-gray-800 hover:text-white rounded-lg transition duration-300 text-left"
          >
            Profile
          </button>
        </div> */}
        {/* Logout Button */}
        <div className="absolute bottom-5 left-5 right-5">
          <button
            className="flex items-center justify-center gap-3 w-full px-4 py-3 bg-white text-[#213555] rounded-lg hover:bg-gray-800 hover:text-white transition-colors font-medium"
            onClick={() => {
              localStorage.removeItem(ACCESS_TOKEN);
              localStorage.removeItem(REFRESH_TOKEN);
              localStorage.removeItem("userData");
              localStorage.removeItem("userPermissions");
              navigate("/");
            }}
          >
            <IoLogOut className="text-xl" />
            LOGOUT
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white shadow-sm">
          <div className="flex items-center justify-between p-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden text-gray-600"
            >
              <IoMenu size={24} />
            </button>
            <h1 className="text-xl font-semibold text-gray-800">
              Map Templates
            </h1>
            <div className="flex items-center gap-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search map templates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-64 px-4 py-2 pl-4 pr-10 text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:border-[#213555] focus:ring-1 focus:ring-[#213555]"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                  <svg
                    className="w-5 h-5 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>
              {/* Cart Icon */}
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative p-2 text-gray-600 hover:text-[#213555]"
              >
                <FaShoppingCart size={24} />
                {cartItems.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">
                    {cartItems.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-auto mt-1 p-10">
          <div className="max-w-8xl mx-auto">
            {/* Map Templates Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {loading ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  Loading map templates...
                </div>
              ) : error ? (
                <div className="col-span-full text-center py-8 text-red-500">
                  {error}
                </div>
              ) : filteredTemplates.length === 0 ? (
                <div className="col-span-full text-center py-8 text-gray-500">
                  No map templates found matching your search.
                </div>
              ) : (
                filteredTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300"
                  >
                    <img
                      src={template.preview_image || "https://placehold.co/300x200"}
                      onError={(e) => {
                        console.error('Image failed to load:', template.preview_image);
                        e.target.src = 'https://placehold.co/300x200';
                      }}
                      alt={template.title}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-6">
                      <h2 className="text-xl font-semibold text-gray-900 mb-2">
                        {template.title}
                      </h2>
                      <p className="text-gray-600 mb-4 line-clamp-2 h-[48px] overflow-hidden">
                        {template.description}
                      </p>
                      <div className="flex justify-between items-center">
                        <span className="text-2xl font-bold text-[#213555]">
                          ₱{Number(template.price).toLocaleString()}
                        </span>
                        <button
                          onClick={() => {
                            setSelectedTemplate(template);
                            setShowDetailsModal(true);
                          }}
                          className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886] transition-colors duration-300"
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cart Modal */}
            {isCartOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-2xl font-bold text-gray-900">Shopping Cart</h2>
                    <button
                      onClick={() => setIsCartOpen(false)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <FaTimes size={24} />
                    </button>
                  </div>

                  {cartItems.length === 0 ? (
                    <p className="text-gray-600 text-center py-8">Your cart is empty</p>
                  ) : (
                    <>
                      <div className="space-y-4">
                        {cartItems.map((item) => (
                          <div key={item.id} className="flex items-center justify-between border-b pb-4">
                            <div className="flex items-center space-x-4">
                              <img
                                src={item.preview_image || "https://placehold.co/100x100"}
                                alt={item.title}
                                className="w-20 h-20 object-cover rounded"
                              />
                              <div>
                                <h3 className="font-semibold">{item.title}</h3>
                                <p className="text-gray-600">₱{Number(item.price).toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-4">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                  className="px-2 py-1 bg-gray-200 rounded"
                                >
                                  -
                                </button>
                                <span className="w-8 text-center">{item.quantity}</span>
                                <button
                                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                  className="px-2 py-1 bg-gray-200 rounded"
                                >
                                  +
                                </button>
                              </div>
                              <button
                                onClick={() => removeFromCart(item.id)}
                                className="text-red-500 hover:text-red-700"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-6 border-t pt-4">
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-lg font-semibold">Total:</span>
                          <span className="text-2xl font-bold text-[#213555]">
                            ₱{getCartTotal().toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-end space-x-4">
                          <button
                            onClick={() => setIsCartOpen(false)}
                            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-100"
                          >
                            Continue Shopping
                          </button>
                          <button
                            onClick={() => {
                              setIsCartOpen(false);
                              setShowCheckoutModal(true);
                            }}
                            className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886]"
                          >
                            Checkout
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Checkout Modal */}
            {showCheckoutModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-2xl font-bold text-gray-900">Checkout</h2>
                    <button
                      onClick={() => setShowCheckoutModal(false)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <FaTimes size={24} />
                    </button>
                  </div>

                  {/* THIS IS THE CHECKOUT FORM */}
                  <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          First Name *
                        </label>
                        <input
                          type="text"
                          name="firstName"
                          value={checkoutForm.firstName}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Last Name *
                        </label>
                        <input
                          type="text"
                          name="lastName"
                          value={checkoutForm.lastName}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Email *
                        </label>
                        <input
                          type="email"
                          name="email"
                          value={checkoutForm.email}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          value={checkoutForm.phone}
                          onChange={handleInputChange}
                          required
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Company Name
                      </label>
                      <input
                        type="text"
                        name="company"
                        value={checkoutForm.company}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Address *
                      </label>
                      <textarea
                        name="address"
                        value={checkoutForm.address}
                        onChange={handleInputChange}
                        required
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                      ></textarea>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Additional Notes
                      </label>
                      <textarea
                        name="notes"
                        value={checkoutForm.notes}
                        onChange={handleInputChange}
                        rows="2"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                      ></textarea>
                    </div>

                    {/* Payment Method Section */}
                    <div className="border-t pt-4">
                      <h3 className="text-lg font-semibold mb-4">Payment Method</h3>
                      <div className="space-y-4">
                        <div className="flex items-center space-x-3">
                          <input
                            type="radio"
                            id="gcash"
                            name="paymentMethod"
                            value="gcash"
                            checked={checkoutForm.paymentMethod === "gcash"}
                            onChange={handleInputChange}
                            className="h-4 w-4 text-[#213555] focus:ring-[#213555]"
                          />
                          <label htmlFor="gcash" className="text-sm font-medium text-gray-700">
                            GCash
                          </label>
                        </div>
                        <div className="flex items-center space-x-3">
                          <input
                            type="radio"
                            id="bank"
                            name="paymentMethod"
                            value="bank"
                            checked={checkoutForm.paymentMethod === "bank"}
                            onChange={handleInputChange}
                            className="h-4 w-4 text-[#213555] focus:ring-[#213555]"
                          />
                          <label htmlFor="bank" className="text-sm font-medium text-gray-700">
                            Bank Transfer
                          </label>
                        </div>

                        {/* Payment Details */}
                        <div className="ml-7 mt-2 p-4 bg-gray-50 rounded-md">
                          {checkoutForm.paymentMethod === "gcash" ? (
                            <div className="space-y-2">
                              <p className="font-medium">GCash Details:</p>
                              <p>Account Name: DENR MGB</p>
                              <p>GCash Number: 09XX-XXX-XXXX</p>
                              <p>Please send the exact amount: ₱{getCartTotal().toLocaleString()}</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <p className="font-medium">Bank Account Details:</p>
                              <p>Bank: BDO</p>
                              <p>Account Name: DENR MGB</p>
                              <p>Account Number: XXXX-XXXX-XXXX</p>
                              <p>Please transfer the exact amount: ₱{getCartTotal().toLocaleString()}</p>
                            </div>
                          )}
                        </div>

                        {/* Payment Reference Number */}
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Payment Reference Number *
                          </label>
                          <input
                            type="text"
                            name="paymentReference"
                            value={checkoutForm.paymentReference}
                            onChange={handleInputChange}
                            required
                            placeholder={`Enter your ${checkoutForm.paymentMethod === "gcash" ? "GCash" : "bank transfer"} reference number`}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                          />
                        </div>

                        {/* Payment Proof Upload */}
                        <div className="mt-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Upload Payment Screenshot *
                          </label>
                          <input
                            type="file"
                            name="paymentProof"
                            accept="image/*"
                            required
                            onChange={(e) => {
                              setCheckoutForm(prev => ({
                                ...prev,
                                paymentProof: e.target.files[0]
                              }));
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-[#213555]"
                          />
                          <p className="text-sm text-gray-500 mt-1">
                            Please upload a screenshot of your payment confirmation
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <div className="flex justify-between items-center mb-4">
                        <span className="text-lg font-semibold">Order Total:</span>
                        <span className="text-2xl font-bold text-[#213555]">
                          ₱{getCartTotal().toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end space-x-4">
                      <button
                        type="button"
                        onClick={() => {
                          setShowCheckoutModal(false);
                          setIsCartOpen(true);
                        }}
                        className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-100"
                      >
                        Back to Cart
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886]"
                      >
                        Place Order
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Loading Overlay */}
            {isLoading && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
                <div className="bg-white p-6 rounded-lg shadow-xl flex flex-col items-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#213555] mb-4"></div>
                  <p className="text-gray-700">Processing your order...</p>
                </div>
              </div>
            )}

            {/* Success Modal */}
            {showSuccessModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
                <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4">
                  <div className="text-center">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                      <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Order Placed Successfully!</h3>
                    <p className="text-sm text-gray-500 mb-4">
                      Thank you for your order. We will process it shortly and send you a confirmation email.
                    </p>
                    <button
                      onClick={() => setShowSuccessModal(false)}
                      className="w-full px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886]"
                    >
                      Continue Shopping
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Failed Modal */}
            {showFailedModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
                <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4">
                  <div className="text-center">
                    <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                      <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Order Failed</h3>
                    <p className="text-sm text-gray-500 mb-4">{errorMessage}</p>
                    <button
                      onClick={() => setShowFailedModal(false)}
                      className="w-full px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                    >
                      Try Again
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Details Modal */}
            {showDetailsModal && selectedTemplate && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-start mb-4">
                    <h2 className="text-2xl font-bold text-gray-900">{selectedTemplate.title}</h2>
                    <button
                      onClick={() => {
                        setShowDetailsModal(false);
                        setSelectedTemplate(null);
                        setQuantity(1);
                      }}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <FaTimes size={24} />
                    </button>
                  </div>
                  
                  <img
                    src={selectedTemplate.preview_image || "https://placehold.co/600x400"}
                    alt={selectedTemplate.title}
                    className="w-full h-64 object-cover rounded-lg mb-4"
                  />
                  
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold mb-2">Description</h3>
                    <p className="text-gray-600">{selectedTemplate.description}</p>
                  </div>

                  <div className="mb-4">
                    <h3 className="text-lg font-semibold mb-2">Price</h3>
                    <p className="text-2xl font-bold text-[#213555]">₱{Number(selectedTemplate.price).toLocaleString()}</p>
                  </div>

                  <div className="mb-6">
                    <h3 className="text-lg font-semibold mb-2">Purchase Quantity</h3>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="px-3 py-1 bg-gray-200 rounded-md"
                      >
                        -
                      </button>
                      <span className="text-lg font-semibold">{quantity}</span>
                      <button
                        onClick={() => setQuantity(quantity + 1)}
                        className="px-3 py-1 bg-gray-200 rounded-md"
                      >
                        +
                      </button>
                    </div>
                    <p className="text-gray-600 mt-2">
                      Total: ₱{(Number(selectedTemplate.price) * quantity).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex justify-end gap-4">
                    <button
                      onClick={() => {
                        setShowDetailsModal(false);
                        setSelectedTemplate(null);
                        setQuantity(1);
                      }}
                      className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        addToCart(selectedTemplate, quantity);
                        setShowDetailsModal(false);
                        setSelectedTemplate(null);
                        setQuantity(1);
                        setIsCartOpen(true);
                      }}
                      className="px-4 py-2 bg-[#213555] text-white rounded-md hover:bg-[#395886]"
                    >
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
