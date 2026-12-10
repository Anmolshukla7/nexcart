import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <Link to="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white">NexCart</span>
          </Link>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400 max-w-xs">
            Curated modern essentials, seamless Razorpay checkout, and real-time order tracking.
          </p>
        </div>

        <div className="text-sm space-y-2">
          <h4 className="font-semibold text-slate-900 dark:text-white">Storefront</h4>
          <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
            <li><Link to="/products" className="hover:text-brand-600">All Products</Link></li>
            <li><Link to="/cart" className="hover:text-brand-600">Shopping Cart</Link></li>
            <li><Link to="/wishlist" className="hover:text-brand-600">Wishlist</Link></li>
            <li><Link to="/orders" className="hover:text-brand-600">Track Orders</Link></li>
          </ul>
        </div>

        <div className="text-sm space-y-2">
          <h4 className="font-semibold text-slate-900 dark:text-white">Account & Support</h4>
          <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
            <li><Link to="/profile" className="hover:text-brand-600">My Profile & Addresses</Link></li>
            <li><Link to="/login" className="hover:text-brand-600">Sign In</Link></li>
            <li><Link to="/register" className="hover:text-brand-600">Create Account</Link></li>
            <li>Free shipping on orders above ₹999</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-900 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} NexCart E-Commerce. Built with Spring Boot & React.
      </div>
    </footer>
  );
}
