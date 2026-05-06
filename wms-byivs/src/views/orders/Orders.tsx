import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Orders = () => {
  const [editingOrder, setEditingOrder] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  

  const handleEditOrder = (orderId: string) => {
    setEditingOrder(orderId);
  };

  const handleCancelEdit = () => {
    setEditingOrder(null);
  };

  const handleDeleteOrder = (orderId: string) => {
    setShowDeleteConfirm(orderId);
  };

  const confirmDeleteOrder = () => {
    if (showDeleteConfirm) {
      // Call API to delete order
      deleteOrder(showDeleteConfirm);
      setShowDeleteConfirm(null);
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(null);
  };

  const handleSaveOrder = async (orderData: any) => {
    // Validate that order has at least one product
    if (!orderData.items || orderData.items.length === 0) {
      alert('Cannot save order without products');
      return;
    }
    
    try {
      await updateOrder(orderData);
      setEditingOrder(null);
    } catch (error) {
      console.error('Failed to save order:', error);
    }
  };


  return (
    <div className="orders-page">
      {/* ... existing code ... */}
      
      {editingOrder && (
        <div className="edit-order-modal">
          <div className="modal-content">
            <h3>Edit Order</h3>
            <OrderForm 
              orderId={editingOrder} 
              onSave={handleSaveOrder}
              onCancel={handleCancelEdit}
            />
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="confirm-delete-modal">
          <div className="modal-content">
            <h3>Confirm Delete</h3>
            <p>Are you sure you want to delete this order? This action cannot be undone.</p>
            <div className="modal-actions">
              <button onClick={cancelDelete}>Cancel</button>
              <button onClick={confirmDeleteOrder} className="danger">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* ... existing code ... */}
    </div>
  );
};

// Add a new component for the order form
const OrderForm = ({ orderId, onSave, onCancel }) => {
  const [order, setOrder] = useState<any>({
    items: []
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ ...order, id: orderId });
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* ... form fields ... */}
      <div className="form-group">
        <label>Products</label>
        <div className="products-list">
          {order.items.map((item, index) => (
            <div key={index} className="product-item">
              {/* Product details */}
              <button type="button" onClick={() => removeItem(index)}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={addItem}>
            Add Product
          </button>
        </div>
      </div>
      
      <div className="form-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button type="submit" disabled={order.items.length === 0}>
          Save Changes
        </button>
      </div>
    </form>
  );
};