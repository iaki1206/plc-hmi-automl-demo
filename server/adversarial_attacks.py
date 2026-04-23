#!/usr/bin/env python3
"""
Adversarial Attacks Service
Implements FGSM and PGD attacks for robustness testing
For Master's dissertation adversarial robustness module
"""

import sys
import json
import numpy as np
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

def fgsm_attack(model, X, y, epsilon=0.1):
    """
    Fast Gradient Sign Method (FGSM) attack
    
    Args:
        model: Trained classifier
        X: Input samples
        y: True labels
        epsilon: Perturbation magnitude
    
    Returns:
        Adversarial examples and attack statistics
    """
    X_adv = []
    success_count = 0
    perturbations = []
    
    for i in range(len(X)):
        x = X[i].copy()
        
        # Get original prediction
        orig_pred = model.predict([x])[0]
        orig_proba = model.predict_proba([x])[0]
        
        # Simple gradient approximation using finite differences
        # In production, use actual gradients from the model
        gradient = np.zeros_like(x)
        delta = 0.001
        
        for j in range(len(x)):
            x_plus = x.copy()
            x_plus[j] += delta
            x_minus = x.copy()
            x_minus[j] -= delta
            
            prob_plus = model.predict_proba([x_plus])[0][1]
            prob_minus = model.predict_proba([x_minus])[0][1]
            
            gradient[j] = (prob_plus - prob_minus) / (2 * delta)
        
        # Apply FGSM perturbation
        perturbation = epsilon * np.sign(gradient)
        x_adv = x + perturbation
        
        # Clip to valid range [0, 1] after normalization
        x_adv = np.clip(x_adv, 0, 1)
        
        # Check if attack succeeded (prediction changed)
        adv_pred = model.predict([x_adv])[0]
        adv_proba = model.predict_proba([x_adv])[0]
        
        if orig_pred != adv_pred:
            success_count += 1
        
        X_adv.append(x_adv.tolist())
        perturbations.append(perturbation.tolist())
    
    attack_success_rate = success_count / len(X)
    
    return {
        'X_adv': X_adv,
        'perturbations': perturbations,
        'success_rate': float(attack_success_rate),
        'epsilon': float(epsilon),
        'attack_type': 'FGSM'
    }

def pgd_attack(model, X, y, epsilon=0.1, alpha=0.01, num_iter=10):
    """
    Projected Gradient Descent (PGD) attack
    
    Args:
        model: Trained classifier
        X: Input samples
        y: True labels
        epsilon: Maximum perturbation magnitude
        alpha: Step size
        num_iter: Number of iterations
    
    Returns:
        Adversarial examples and attack statistics
    """
    X_adv = []
    success_count = 0
    perturbations = []
    
    for i in range(len(X)):
        x = X[i].copy()
        
        # Get original prediction
        orig_pred = model.predict([x])[0]
        orig_proba = model.predict_proba([x])[0]
        
        # Initialize adversarial example with small random noise
        x_adv = x + np.random.uniform(-epsilon, epsilon, size=x.shape)
        x_adv = np.clip(x_adv, 0, 1)
        
        # Iterative attack
        for iteration in range(num_iter):
            # Compute gradient (finite differences approximation)
            gradient = np.zeros_like(x_adv)
            delta = 0.001
            
            for j in range(len(x_adv)):
                x_plus = x_adv.copy()
                x_plus[j] += delta
                x_minus = x_adv.copy()
                x_minus[j] -= delta
                
                prob_plus = model.predict_proba([x_plus])[0][1]
                prob_minus = model.predict_proba([x_minus])[0][1]
                
                gradient[j] = (prob_plus - prob_minus) / (2 * delta)
            
            # Update adversarial example
            x_adv = x_adv + alpha * np.sign(gradient)
            
            # Project back to epsilon ball
            perturbation = x_adv - x
            perturbation = np.clip(perturbation, -epsilon, epsilon)
            x_adv = x + perturbation
            
            # Clip to valid range
            x_adv = np.clip(x_adv, 0, 1)
        
        # Check if attack succeeded
        adv_pred = model.predict([x_adv])[0]
        adv_proba = model.predict_proba([x_adv])[0]
        
        if orig_pred != adv_pred:
            success_count += 1
        
        X_adv.append(x_adv.tolist())
        perturbations.append((x_adv - x).tolist())
    
    attack_success_rate = success_count / len(X)
    
    return {
        'X_adv': X_adv,
        'perturbations': perturbations,
        'success_rate': float(attack_success_rate),
        'epsilon': float(epsilon),
        'alpha': float(alpha),
        'num_iter': int(num_iter),
        'attack_type': 'PGD'
    }

def calculate_perturbation_metrics(X_original, X_adv):
    """
    Calculate perturbation statistics
    """
    X_original = np.array(X_original)
    X_adv = np.array(X_adv)
    
    # L2 norm (Euclidean distance)
    l2_norms = np.linalg.norm(X_adv - X_original, axis=1)
    
    # L-infinity norm (maximum absolute difference)
    linf_norms = np.max(np.abs(X_adv - X_original), axis=1)
    
    return {
        'l2_mean': float(np.mean(l2_norms)),
        'l2_std': float(np.std(l2_norms)),
        'l2_max': float(np.max(l2_norms)),
        'linf_mean': float(np.mean(linf_norms)),
        'linf_std': float(np.std(linf_norms)),
        'linf_max': float(np.max(linf_norms))
    }

def main():
    """
    Main function to process adversarial attack request
    Expects JSON input from stdin with:
    {
        "X_train": [[...], ...],
        "y_train": [0, 1, ...],
        "X_test": [[...], ...],
        "y_test": [0, 1, ...],
        "attack_type": "fgsm" or "pgd",
        "epsilon": 0.1,
        "alpha": 0.01 (PGD only),
        "num_iter": 10 (PGD only)
    }
    """
    try:
        # Read input from stdin
        input_data = json.loads(sys.stdin.read())
        
        X_train = np.array(input_data['X_train'])
        y_train = np.array(input_data['y_train'])
        X_test = np.array(input_data['X_test'])
        y_test = np.array(input_data['y_test'])
        attack_type = input_data.get('attack_type', 'fgsm')
        epsilon = input_data.get('epsilon', 0.1)
        
        # Normalize features
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
        
        # Train model
        model = train_model(X_train_scaled, y_train)
        
        # Get baseline accuracy
        baseline_accuracy = model.score(X_test_scaled, y_test)
        
        # Generate adversarial examples
        if attack_type.lower() == 'fgsm':
            attack_result = fgsm_attack(model, X_test_scaled, y_test, epsilon)
        elif attack_type.lower() == 'pgd':
            alpha = input_data.get('alpha', 0.01)
            num_iter = input_data.get('num_iter', 10)
            attack_result = pgd_attack(model, X_test_scaled, y_test, epsilon, alpha, num_iter)
        else:
            raise ValueError(f"Unknown attack type: {attack_type}")
        
        # Calculate perturbation metrics
        perturbation_metrics = calculate_perturbation_metrics(X_test_scaled, attack_result['X_adv'])
        
        # Evaluate model on adversarial examples
        X_adv = np.array(attack_result['X_adv'])
        adversarial_accuracy = model.score(X_adv, y_test)
        
        # Combine results
        result = {
            **attack_result,
            'baseline_accuracy': float(baseline_accuracy),
            'adversarial_accuracy': float(adversarial_accuracy),
            'robustness_score': float(adversarial_accuracy / baseline_accuracy) if baseline_accuracy > 0 else 0,
            'perturbation_metrics': perturbation_metrics
        }
        
        # Output results as JSON
        print(json.dumps(result))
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
