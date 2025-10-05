import sqlite3
from datetime import datetime, date
import json
import os

class BudgetDatabase:
    def __init__(self, db_name="budget.db"):
        self.db_name = db_name
        self.init_database()
    
    def init_database(self):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        # Create transactions table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                amount REAL NOT NULL,
                category TEXT NOT NULL,
                description TEXT,
                type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
                created_at TEXT NOT NULL
            )
        ''')
        
        # Create categories table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                color TEXT NOT NULL,
                icon TEXT NOT NULL
            )
        ''')
        
        # Insert default categories
        default_categories = [
            ('Food', '#FF6B6B', '🍕'),
            ('Transport', '#4ECDC4', '🚗'),
            ('Entertainment', '#45B7D1', '🎬'),
            ('Shopping', '#96CEB4', '🛍️'),
            ('Bills', '#FFEAA7', '📄'),
            ('Healthcare', '#DDA0DD', '🏥'),
            ('Education', '#98D8C8', '📚'),
            ('Travel', '#F7DC6F', '✈️'),
            ('Gifts', '#BB8FCE', '🎁'),
            ('Salary', '#48BB78', '💰'),
            ('Freelance', '#4299E1', '💼'),
            ('Investments', '#9F7AEA', '📈'),
            ('Other', '#85C1E9', '📦')
        ]
        
        cursor.executemany('''
            INSERT OR IGNORE INTO categories (name, color, icon) 
            VALUES (?, ?, ?)
        ''', default_categories)
        
        conn.commit()
        conn.close()
    
    def add_transaction(self, date, amount, category, description, transaction_type):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        cursor.execute('''
            INSERT INTO transactions (date, amount, category, description, type, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (date, amount, category, description, transaction_type, datetime.now().isoformat()))
        
        conn.commit()
        conn.close()
        return True
    
    def get_categories(self):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        cursor.execute('SELECT name, color, icon FROM categories ORDER BY name')
        categories = cursor.fetchall()
        conn.close()
        return categories
    
    def get_transactions(self, date_filter=None, type_filter=None, start_date=None, end_date=None):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        query = 'SELECT * FROM transactions WHERE 1=1'
        params = []
        
        if date_filter:
            query += ' AND date = ?'
            params.append(date_filter)
        
        if type_filter:
            query += ' AND type = ?'
            params.append(type_filter)
            
        if start_date and end_date:
            query += ' AND date >= ? AND date <= ?'
            params.extend([start_date, end_date])
        
        query += ' ORDER BY date DESC, id DESC'
        
        cursor.execute(query, params)
        transactions = cursor.fetchall()
        conn.close()
        
        # Convert to list of dictionaries
        result = []
        for t in transactions:
            result.append({
                'id': t[0],
                'date': t[1],
                'amount': t[2],
                'category': t[3],
                'description': t[4],
                'type': t[5],
                'created_at': t[6]
            })
        
        return result
    
    def delete_transaction(self, transaction_id):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        cursor.execute('DELETE FROM transactions WHERE id = ?', (transaction_id,))
        conn.commit()
        conn.close()
        return True
    
    def get_stats(self, start_date, end_date):
        conn = sqlite3.connect(self.db_name)
        cursor = conn.cursor()
        
        # Get total income
        cursor.execute('''
            SELECT COALESCE(SUM(amount), 0) FROM transactions 
            WHERE type = 'income' AND date >= ? AND date <= ?
        ''', (start_date, end_date))
        total_income = cursor.fetchone()[0] or 0
        
        # Get total expenses
        cursor.execute('''
            SELECT COALESCE(SUM(amount), 0) FROM transactions 
            WHERE type = 'expense' AND date >= ? AND date <= ?
        ''', (start_date, end_date))
        total_expenses = cursor.fetchone()[0] or 0
        
        # Get expenses by category
        cursor.execute('''
            SELECT category, SUM(amount) FROM transactions 
            WHERE type = 'expense' AND date >= ? AND date <= ?
            GROUP BY category
        ''', (start_date, end_date))
        expenses_result = cursor.fetchall()
        expenses_by_category = {row[0]: row[1] for row in expenses_result if row[1] is not None}
        
        # Get income by category
        cursor.execute('''
            SELECT category, SUM(amount) FROM transactions 
            WHERE type = 'income' AND date >= ? AND date <= ?
            GROUP BY category
        ''', (start_date, end_date))
        income_result = cursor.fetchall()
        income_by_category = {row[0]: row[1] for row in income_result if row[1] is not None}
        
        # Get transaction count
        cursor.execute('''
            SELECT COUNT(*) FROM transactions 
            WHERE date >= ? AND date <= ?
        ''', (start_date, end_date))
        transaction_count = cursor.fetchone()[0] or 0
        
        conn.close()
        
        return {
            'total_income': total_income,
            'total_expenses': total_expenses,
            'balance': total_income - total_expenses,
            'expenses_by_category': expenses_by_category,
            'income_by_category': income_by_category,
            'start_date': start_date,
            'end_date': end_date,
            'transaction_count': transaction_count
        }
    
    def get_monthly_summary(self, year, month):
        """Alternative method for monthly stats"""
        start_date = f"{year}-{month:02d}-01"
        
        # Calculate last day of month
        if month == 12:
            end_date = f"{year}-12-31"
        else:
            end_date = f"{year}-{month+1:02d}-01"
        
        return self.get_stats(start_date, end_date)
    
    def get_daily_transactions(self, specific_date=None):
        """Get transactions for a specific day"""
        if specific_date is None:
            specific_date = date.today().isoformat()
        
        return self.get_transactions(date_filter=specific_date)
    
    def export_transactions(self, start_date=None, end_date=None):
        """Export transactions for given date range"""
        return self.get_transactions(start_date=start_date, end_date=end_date)

# Create global instance
db = BudgetDatabase()

# For compatibility with the original code structure
def init_db(app):
    # Database is already initialized in BudgetDatabase constructor
    pass

# Additional utility functions
def format_inr(amount):
    """Format amount as INR currency"""
    return "₹{:,.2f}".format(amount)

def get_category_icon(category_name):
    """Get icon for a category"""
    icon_map = {
        'Food': '🍕',
        'Transport': '🚗',
        'Entertainment': '🎬',
        'Shopping': '🛍️',
        'Bills': '📄',
        'Healthcare': '🏥',
        'Education': '📚',
        'Travel': '✈️',
        'Gifts': '🎁',
        'Salary': '💰',
        'Freelance': '💼',
        'Investments': '📈',
        'Other': '📦'
    }
    return icon_map.get(category_name, '📦')

def get_category_color(category_name):
    """Get color for a category"""
    color_map = {
        'Food': '#FF6B6B',
        'Transport': '#4ECDC4',
        'Entertainment': '#45B7D1',
        'Shopping': '#96CEB4',
        'Bills': '#FFEAA7',
        'Healthcare': '#DDA0DD',
        'Education': '#98D8C8',
        'Travel': '#F7DC6F',
        'Gifts': '#BB8FCE',
        'Salary': '#48BB78',
        'Freelance': '#4299E1',
        'Investments': '#9F7AEA',
        'Other': '#85C1E9'
    }
    return color_map.get(category_name, '#85C1E9')