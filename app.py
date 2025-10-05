from flask import Flask, render_template, request, jsonify, send_file
from budget_db import db
from datetime import datetime, date
import csv
import io
import json
import os

app = Flask(__name__)

def format_inr(amount):
    """Format amount as INR currency"""
    return "₹{:,.2f}".format(amount)

@app.route('/')
def index():
    """Data Entry Page"""
    categories = db.get_categories()
    today = date.today().isoformat()
    return render_template('index.html', categories=categories, today=today)

@app.route('/stats')
def stats():
    """Statistics Page"""
    return render_template('stats.html')

@app.route('/history')
def history():
    """Transaction History Page"""
    return render_template('history.html')

# API Routes
@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    try:
        data = request.json
        db.add_transaction(
            date=data['date'],
            amount=float(data['amount']),
            category=data['category'],
            description=data.get('description', ''),
            transaction_type=data['type']
        )
        return jsonify({'success': True, 'message': 'Transaction added successfully!'})
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 400

@app.route('/api/transactions')
def get_transactions():
    date_filter = request.args.get('date')
    type_filter = request.args.get('type')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    
    transactions = db.get_transactions(
        date_filter=date_filter,
        type_filter=type_filter,
        start_date=start_date,
        end_date=end_date
    )
    return jsonify(transactions)

@app.route('/api/transactions/<int:transaction_id>', methods=['DELETE'])
def delete_transaction(transaction_id):
    db.delete_transaction(transaction_id)
    return jsonify({'success': True})

@app.route('/api/stats')
def get_stats():
    start_date = request.args.get('start_date', date.today().replace(day=1).isoformat())
    end_date = request.args.get('end_date', date.today().isoformat())
    
    stats_data = db.get_stats(start_date, end_date)
    return jsonify(stats_data)

@app.route('/api/export')
def export_data():
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    format_type = request.args.get('format', 'csv')
    
    transactions = db.get_transactions(start_date=start_date, end_date=end_date)
    
    if format_type == 'json':
        data = {
            'export_info': {
                'start_date': start_date or 'All',
                'end_date': end_date or 'All',
                'exported_at': datetime.now().isoformat(),
                'total_transactions': len(transactions)
            },
            'transactions': transactions,
            'summary': calculate_export_summary(transactions)
        }
        
        output = io.BytesIO()
        output.write(json.dumps(data, indent=2).encode('utf-8'))
        output.seek(0)
        
        return send_file(
            output,
            mimetype='application/json',
            as_attachment=True,
            download_name=f'budget_export_{start_date or "all"}_to_{end_date or "all"}.json'
        )
    
    else:  # CSV
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Write header
        writer.writerow(['Date', 'Type', 'Category', 'Description', 'Amount (₹)', 'Created At'])
        
        # Write data
        for t in transactions:
            writer.writerow([
                t['date'],
                t['type'].title(),
                t['category'],
                t['description'],
                t['amount'],
                t['created_at']
            ])
        
        # Write summary
        writer.writerow([])
        writer.writerow(['SUMMARY'])
        writer.writerow(['Start Date', start_date or 'All'])
        writer.writerow(['End Date', end_date or 'All'])
        writer.writerow(['Total Transactions', len(transactions)])
        
        summary = calculate_export_summary(transactions)
        writer.writerow(['Total Income', f"₹{summary['total_income']:,.2f}"])
        writer.writerow(['Total Expenses', f"₹{summary['total_expenses']:,.2f}"])
        writer.writerow(['Net Balance', f"₹{summary['balance']:,.2f}"])
        
        output.seek(0)
        return send_file(
            io.BytesIO(output.getvalue().encode('utf-8')),
            mimetype='text/csv',
            as_attachment=True,
            download_name=f'budget_export_{start_date or "all"}_to_{end_date or "all"}.csv'
        )

def calculate_export_summary(transactions):
    total_income = sum(t['amount'] for t in transactions if t['type'] == 'income')
    total_expenses = sum(t['amount'] for t in transactions if t['type'] == 'expense')
    balance = total_income - total_expenses
    
    return {
        'total_income': total_income,
        'total_expenses': total_expenses,
        'balance': balance
    }

@app.route('/api/categories')
def get_categories():
    categories = db.get_categories()
    return jsonify([{
        'name': c[0],
        'color': c[1],
        'icon': c[2]
    } for c in categories])

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)