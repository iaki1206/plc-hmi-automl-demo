#!/usr/bin/env python3
"""
SHAP Explainer Service
Calculates SHAP (SHapley Additive exPlanations) values for feature importance
Production-grade explainable AI module for anomaly interpretation
"""

import sys
import json
import numpy as np
import shap
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler

def train_model(X_train, y_train):
    """
    Train a Random Forest classifier for anomaly detection
    """
    model = RandomForestClassifier(
        n_estimators=100,
        max_depth=10,
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train, y_train)
    return model

def calculate_shap_values(model, X_background, X_explain, feature_names):
    """
    Calculate SHAP values using TreeExplainer for Random Forest
    
    Args:
        model: Trained Random Forest model
        X_background: Background dataset for SHAP (typically training data sample)
        X_explain: Data points to explain
        feature_names: List of feature names
    
    Returns:
        Dictionary with SHAP values and explanations
    """
    # Create SHAP explainer
    explainer = shap.TreeExplainer(model, X_background)
    
    # Calculate SHAP values
    shap_values = explainer.shap_values(X_explain)
    
    # For binary classification, shap_values is a list [class_0, class_1]
    # We use class_1 (anomaly class) for explanation
    if isinstance(shap_values, list):
        shap_values_anomaly = shap_values[1]
    else:
        shap_values_anomaly = shap_values
    
    # Get base value (expected value)
    base_value = explainer.expected_value
    if isinstance(base_value, list):
        base_value = base_value[1]
    
    # Calculate feature importance (mean absolute SHAP value)
    feature_importance = np.abs(shap_values_anomaly).mean(axis=0)
    
    # Sort features by importance
    importance_order = np.argsort(feature_importance)[::-1]
    
    results = {
        'shap_values': shap_values_anomaly.tolist(),
        'base_value': float(base_value),
        'feature_importance': {
            feature_names[i]: float(feature_importance[i])
            for i in range(len(feature_names))
        },
        'top_features': [
            {
                'name': feature_names[i],
                'importance': float(feature_importance[i]),
                'rank': int(rank + 1)
            }
            for rank, i in enumerate(importance_order[:10])
        ]
    }
    
    return results

def generate_natural_language_explanation(shap_values, feature_names, feature_values, base_value):
    """
    Generate human-readable explanation from SHAP values
    
    Args:
        shap_values: SHAP values for a single prediction
        feature_names: List of feature names
        feature_values: Actual feature values
        base_value: Base value (expected model output)
    
    Returns:
        Natural language explanation string
    """
    # Get top contributing features (positive and negative)
    contributions = [(feature_names[i], shap_values[i], feature_values[i]) 
                     for i in range(len(feature_names))]
    contributions.sort(key=lambda x: abs(x[1]), reverse=True)
    
    # Build explanation
    explanation = f"Base anomaly score: {base_value:.3f}\n\n"
    explanation += "Top factors increasing anomaly likelihood:\n"
    
    positive_factors = [c for c in contributions if c[1] > 0][:5]
    for name, shap_val, feat_val in positive_factors:
        explanation += f"  • {name} = {feat_val:.3f} (+{shap_val:.3f})\n"
    
    explanation += "\nTop factors decreasing anomaly likelihood:\n"
    negative_factors = [c for c in contributions if c[1] < 0][:5]
    for name, shap_val, feat_val in negative_factors:
        explanation += f"  • {name} = {feat_val:.3f} ({shap_val:.3f})\n"
    
    final_score = base_value + sum(shap_values)
    explanation += f"\nFinal anomaly score: {final_score:.3f}"
    
    if final_score > 0.5:
        explanation += "\n\n⚠️ Classified as ANOMALY"
    else:
        explanation += "\n\n✓ Classified as NORMAL"
    
    return explanation

def main():
    """
    Main function to process SHAP calculation request
    Expects JSON input from stdin with:
    {
        "X_train": [[...], ...],
        "y_train": [0, 1, ...],
        "X_explain": [[...], ...],
        "feature_names": ["feature1", "feature2", ...]
    }
    """
    try:
        # Read input from stdin
        input_data = json.loads(sys.stdin.read())
        
        X_train = np.array(input_data['X_train'])
        y_train = np.array(input_data['y_train'])
        X_explain = np.array(input_data['X_explain'])
        feature_names = input_data['feature_names']
        
        # Normalize features
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_explain_scaled = scaler.transform(X_explain)
        
        # Train model
        model = train_model(X_train_scaled, y_train)
        
        # Use a sample of training data as background for SHAP
        background_size = min(100, len(X_train_scaled))
        background_indices = np.random.choice(len(X_train_scaled), background_size, replace=False)
        X_background = X_train_scaled[background_indices]
        
        # Calculate SHAP values
        shap_results = calculate_shap_values(model, X_background, X_explain_scaled, feature_names)
        
        # Generate natural language explanations for each sample
        explanations = []
        for i in range(len(X_explain_scaled)):
            explanation = generate_natural_language_explanation(
                shap_results['shap_values'][i],
                feature_names,
                X_explain_scaled[i],
                shap_results['base_value']
            )
            explanations.append(explanation)
        
        shap_results['explanations'] = explanations
        
        # Output results as JSON
        print(json.dumps(shap_results))
        sys.exit(0)
        
    except Exception as e:
        error_result = {
            'error': str(e),
            'type': type(e).__name__
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == '__main__':
    main()
