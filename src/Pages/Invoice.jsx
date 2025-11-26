import React from 'react';
import { useReactToPrint } from 'react-to-print';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';

const Invoice = ({ orderData, onClose, onCancelOrder }) => {
  const invoiceRef = React.useRef();

  const handlePrint = useReactToPrint({
    content: () => invoiceRef.current,
    documentTitle: `Invoice-${orderData.orderId}`,
  });

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-2xl font-bold">Invoice</h2>
          <div className="flex gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Print
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
            >
              Close
            </button>
          </div>
        </div>

        {/* Invoice Content */}
        <div ref={invoiceRef} className="p-6">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-2">INVOICE</h1>
            <p className="text-gray-600">
              <strong>Date:</strong> {formatDate(new Date())}
            </p>
          </div>

          {/* Billed To */}
          {orderData.customerInfo && (
            <div className="mb-6">
              <h3 className="font-semibold mb-2">Billed to:</h3>
              <p>{orderData.customerInfo.name}</p>
              {orderData.customerInfo.address && (
                <p>{orderData.customerInfo.address}</p>
              )}
              {orderData.customerInfo.city && orderData.customerInfo.pincode && (
                <p>{orderData.customerInfo.city} {orderData.customerInfo.pincode}</p>
              )}
              {orderData.customerInfo.email && (
                <p>{orderData.customerInfo.email}</p>
              )}
            </div>
          )}

          {/* Items Table */}
          <div className="mb-6">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-300">
                  <th className="text-left py-2">Item</th>
                  <th className="text-center py-2">Quantity</th>
                  <th className="text-right py-2">Price</th>
                  <th className="text-right py-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                {orderData.items?.map((item, index) => (
                  <tr key={index} className="border-b border-gray-200">
                    <td className="py-3">{item.name}</td>
                    <td className="text-center py-3">{item.quantity || 1}</td>
                    <td className="text-right py-3">₹{item.price}</td>
                    <td className="text-right py-3">₹{item.price * (item.quantity || 1)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td colSpan="3" className="text-right py-3">Total</td>
                  <td className="text-right py-3">₹{orderData.amount}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="border-t pt-4">
            <p><strong>Payment method:</strong> Razorpay</p>
            <p><strong>Note:</strong> Thank you for choosing us!</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 border-t flex justify-between">
          <button
            onClick={onCancelOrder}
            className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            Cancel Order
          </button>
          <button
            onClick={handlePrint}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700"
          >
            Download Invoice
          </button>
        </div>
      </div>
    </div>
  );
};

export default Invoice;