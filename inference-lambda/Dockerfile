FROM public.ecr.aws/lambda/python:3.11
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt
COPY app.py ${LAMBDA_TASK_ROOT}/
CMD ["app.lambda_handler"]