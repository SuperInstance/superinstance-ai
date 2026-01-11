# Native Performance Router - Makefile
#
# Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)

# Build variables
BINARY_NAME=native-router
VERSION?=$(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
BUILD_TIME=$(shell date -u +"%Y-%m-%dT%H:%M:%SZ")
LDFLAGS=-ldflags "-X main.version=$(VERSION) -X main.buildTime=$(BUILD_TIME) -w -s"

# Go variables
GOCMD=go
GOBUILD=$(GOCMD) build
GOTEST=$(GOCMD) test
GOGET=$(GOCMD) get
GOMOD=$(GOCMD) mod
GOFMT=gofmt
GOVET=go vet

# Docker variables
DOCKER_IMAGE=native-router
DOCKER_TAG?=latest

.PHONY: all build clean test fmt vet docker-build docker-run help

# Default target
all: build

## build: Build the application
build:
	$(GOBUILD) $(LDFLAGS) -o $(BINARY_NAME) -v ./main.go

## build-linux: Build for Linux
build-linux:
	CGO_ENABLED=0 GOOS=linux GOARCH=amd64 $(GOBUILD) $(LDFLAGS) -o $(BINARY_NAME)-linux-amd64 ./main.go

## build-arm: Build for ARM (Apple Silicon)
build-arm:
	CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 $(GOBUILD) $(LDFLAGS) -o $(BINARY_NAME)-darwin-arm64 ./main.go

## build-all: Build for all platforms
build-all: build-linux build-arm

## clean: Clean build artifacts
clean:
	@echo "Cleaning..."
	@rm -f $(BINARY_NAME)
	@rm -f $(BINARY_NAME)-*
	@go clean

## test: Run tests
test:
	$(GOTEST) -v -race -coverprofile=coverage.out ./...

## test-cover: Run tests with coverage report
test-cover:
	$(GOTEST) -v -race -coverprofile=coverage.out -covermode=atomic ./...
	$(GOCMD) tool cover -html=coverage.out -o coverage.html

## fmt: Format code
fmt:
	$(GOFMT) -s -w .

## vet: Run go vet
vet:
	$(GOVET) ./...

## lint: Run golangci-lint
lint:
	golangci-lint run --timeout 5m

## deps: Download dependencies
deps:
	$(GOMOD) download
	$(GOMOD) tidy

## docker-build: Build Docker image
docker-build:
	docker build -t $(DOCKER_IMAGE):$(DOCKER_TAG) .

## docker-build-multi: Build Docker image for multiple architectures
docker-build-multi:
	docker buildx build --platform linux/amd64,linux/arm64 -t $(DOCKER_IMAGE):$(DOCKER_TAG) .

## docker-run: Run Docker container
docker-run:
	docker run -p 8080:8080 $(DOCKER_IMAGE):$(DOCKER_TAG)

## docker-push: Push Docker image
docker-push:
	docker push $(DOCKER_IMAGE):$(DOCKER_TAG)

## run: Run the application locally
run:
	$(GOBUILD) $(LDFLAGS) -o $(BINARY_NAME) ./main.go
	./$(BINARY_NAME)

## dev: Run in development mode with hot reload
dev:
	air

## install: Install the application
install:
	$(GOBUILD) $(LDFLAGS) -o $(GOPATH)/bin/$(BINARY_NAME) ./main.go

## benchmark: Run benchmarks
benchmark:
	$(GOTEST) -bench=. -benchmem ./...

## pprof: Run with pprof enabled
pprof:
	$(GOBUILD) $(LDFLAGS) -o $(BINARY_NAME) ./main.go
	ROUTER_PPROF_ENABLED=true ./$(BINARY_NAME)

## help: Show this help message
help:
	@echo "Usage: make [target]"
	@echo ""
	@echo "Available targets:"
	@sed -n 's/^##//p' $(MAKEFILE_LIST) | column -t -s ':' | sed -e 's/^/ /'
