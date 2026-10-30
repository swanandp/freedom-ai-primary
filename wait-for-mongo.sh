#!/bin/sh

echo "Waiting for MongoDB to be ready..."

# Wait for MongoDB to be available
until nc -z mongo 27017; do
  echo "MongoDB is not ready yet. Waiting..."
  sleep 2
done

echo "MongoDB is ready!"

# Wait a bit more for replica set to be fully initialized
sleep 5

echo "Proceeding with application startup..."
