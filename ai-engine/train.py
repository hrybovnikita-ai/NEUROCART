from pathlib import Path

import torch
from torch import nn, optim

from models.recommendations import RecommendationNetwork


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "weights" / "recommendations.pth"

torch.manual_seed(42)
torch.set_num_threads(1)


def create_dataset():

    # Synthetic demonstration data
    features = torch.rand(1000, 4)

    category = features[:, 0]
    brand = features[:, 1]
    budget = features[:, 2]
    popularity = features[:, 3]

    targets = (
        category * 0.40
        + brand * 0.25
        + budget * 0.25
        + popularity * 0.10
    )

    return features, targets.unsqueeze(1)


def train_model():

    print("NEUROCART AI ENGINE")
    print("Training recommendation network...")
    print("-" * 50)

    model = RecommendationNetwork()

    features, targets = create_dataset()

    train_x = features[:800]
    train_y = targets[:800]

    validation_x = features[800:]
    validation_y = targets[800:]

    criterion = nn.MSELoss()

    optimizer = optim.Adam(
        model.parameters(),
        lr=0.001
    )

    epochs = 200

    model.train()

    for epoch in range(epochs):

        optimizer.zero_grad()

        predictions = model(train_x)

        loss = criterion(predictions, train_y)

        loss.backward()

        optimizer.step()

        if (epoch + 1) % 20 == 0:
            print(
                f"Epoch [{epoch + 1}/{epochs}] "
                f"Loss: {loss.item():.6f}"
            )

    model.eval()

    with torch.no_grad():
        validation_loss = criterion(
            model(validation_x),
            validation_y
        )

    print(
        f"Validation MSE: "
        f"{validation_loss.item():.6f}"
    )

    MODEL_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    torch.save(model.state_dict(), MODEL_PATH)

    print(f"Model saved: {MODEL_PATH}")
    print("Training completed.")

    return model


def recommend_products(model):

    products = [
        ("Nike Air Max", [0.95, 0.90, 0.80, 0.85]),
        ("Adidas Ultraboost", [0.85, 0.75, 0.90, 0.80]),
        ("MacBook Pro", [0.20, 0.70, 0.15, 0.95]),
        ("New Balance 990", [0.90, 0.80, 0.75, 0.85]),
        ("PlayStation 5", [0.30, 0.50, 0.40, 0.95]),
    ]

    model.eval()

    recommendations = []

    with torch.no_grad():

        for name, features in products:

            tensor = torch.tensor(
                [features],
                dtype=torch.float32
            )

            score = model(tensor).item()

            recommendations.append({
                "product": name,
                "score": score
            })

    recommendations.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    print("\nAI PRODUCT RECOMMENDATIONS")
    print("-" * 50)

    for index, item in enumerate(
        recommendations,
        start=1
    ):
        print(
            f"{index}. {item['product']} | "
            f"Score: {item['score'] * 100:.2f}/100"
        )


if __name__ == "__main__":

    model = train_model()

    recommend_products(model)
